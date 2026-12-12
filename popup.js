"use strict";

const FONT_DATA_URL = "data/ASCII.txt";
const fontSelect = document.getElementById("fontSelect");

let glyphs = null;
let fontLoadStatus = "";
let isComposing = false;
const fontCache = new Map();

async function loadFontList() {
  try {
    const response = await fetch(FONT_DATA_URL);
    if (!response.ok) throw new Error(`Local font data failed: ${response.status}`);
    const fonts = parseFontData(await response.text());
    fontCache.clear();
    fonts.forEach(font => fontCache.set(font.name, font.glyphs));

    fontSelect.replaceChildren();
    fonts.forEach(font => {
      const option = document.createElement("option");
      option.value = font.name;
      option.textContent = font.name;
      fontSelect.appendChild(option);
    });

    const preferred = fonts.some(font => font.name === "3-D")
      ? "3-D"
      : fonts[0]?.name;
    if (preferred) fontSelect.value = preferred;
  } catch (error) {
    fontLoadStatus = "Could not load data/ASCII.txt";
  }
}

async function loadFont(name) {
  if (fontCache.has(name)) {
    glyphs = fontCache.get(name);
    fontLoadStatus = "";
    generate();
    return;
  }

  glyphs = null;
  fontLoadStatus = "Selected font is unavailable";
  generate();
}

function parseFontData(source) {
  const lines = source.replace(/\r/g, "").split("\n");
  const fonts = [];

  for (let index = 0; index < lines.length; index++) {
    const header = /^========== (.*?) ==========$/.exec(lines[index]);
    if (!header) continue;

    const glyphs = new Map();
    let glyphMarker = null;
    let glyphLines = [];
    const finishGlyph = () => {
      if (!glyphMarker) return;

      while (glyphLines.length && glyphLines[glyphLines.length - 1].trim() === "") {
        glyphLines.pop();
      }

      if (glyphLines.length) glyphs.set(glyphMarker, glyphLines);
      glyphMarker = null;
      glyphLines = [];
    };

    for (index++; index < lines.length; index++) {
      if (/^========== .* ==========$/.test(lines[index])) {
        finishGlyph();
        index--;
        break;
      }

      const marker = /^\[(.)\]$/.exec(lines[index]);
      if (marker) {
        finishGlyph();
        glyphMarker = marker[1];
      } else if (glyphMarker) {
        glyphLines.push(lines[index]);
      }
    }
    finishGlyph();

    if (glyphs.size) fonts.push({ name: header[1], glyphs });
  }

  return fonts;
}

const input = document.getElementById("textInput");
const output = document.getElementById("output");
const status = document.getElementById("status");
const copyButton = document.getElementById("copyButton");
const clearButton = document.getElementById("clearButton");
const pinButton = document.getElementById("pinButton");
const isPinnedWindow = new URL(window.location.href).searchParams.has("pinned");
let pinnedResizeTimer = null;
let updatingPinnedWindow = false;
let lastTextWidth = 0;
let lastResultWidth = 0;

if (isPinnedWindow) {
  pinButton.setAttribute("aria-pressed", "true");
  pinButton.title = "Close pinned window";
  pinButton.setAttribute("aria-label", "Close pinned window");
}

function getBrowserWindows() {
  return typeof browser !== "undefined" && browser.windows
    ? browser.windows
    : chrome.windows;
}

async function syncPinnedWindow() {
  if (!isPinnedWindow) return;

  const browserWindows = getBrowserWindows();
  if (!browserWindows) return;

  window.requestAnimationFrame(async () => {
    const width = document.documentElement.scrollWidth;
    const height = document.documentElement.scrollHeight;
    if (!width || !height || updatingPinnedWindow) return;

    const widthDelta = window.outerWidth - window.innerWidth;
    const heightDelta = window.outerHeight - window.innerHeight;

    updatingPinnedWindow = true;
    const targetWidth = Math.max(280, width + Math.max(0, widthDelta));
    const targetHeight = Math.max(280, height + Math.max(0, heightDelta));

    try {
      if (typeof browser !== "undefined" && browser.windows) {
        const current = await browser.windows.getCurrent();
        await browser.windows.update(current.id, {
          width: targetWidth,
          height: targetHeight
        });
      } else {
        await new Promise(resolve => {
          chrome.windows.getCurrent(current => {
            chrome.windows.update(current.id, {
              width: targetWidth,
              height: targetHeight
            }, () => resolve());
          });
        });
      }
    } catch (error) {
      // Keep the DOM resize usable if browser window resizing is unavailable.
    }

    setTimeout(() => {
      updatingPinnedWindow = false;
    }, 100);
  });
}

const resizeObserver = new ResizeObserver(() => {
  const textWidth = input.offsetWidth;
  const resultWidth = output.offsetWidth;

  if (textWidth !== lastTextWidth) {
    lastTextWidth = textWidth;
    lastResultWidth = textWidth;
    output.style.width = `${textWidth}px`;
    output.parentElement.style.width = `${textWidth}px`;
  } else if (resultWidth !== lastResultWidth) {
    lastResultWidth = resultWidth;
    lastTextWidth = resultWidth;
    input.style.width = `${resultWidth}px`;
  }

  if (!isPinnedWindow) return;
  if (pinnedResizeTimer) window.clearTimeout(pinnedResizeTimer);
  pinnedResizeTimer = window.setTimeout(syncPinnedWindow, 80);
});
resizeObserver.observe(input);
resizeObserver.observe(output);

function resetPinnedWindow() {
  if (!isPinnedWindow) return;
  const browserWindows = getBrowserWindows();
  if (!browserWindows) return;

  if (typeof browser !== "undefined" && browser.windows) {
    browser.windows.getCurrent()
      .then(current => browser.windows.update(current.id, { width: 592, height: 700 }))
      .catch(() => {});
    return;
  }

  chrome.windows.getCurrent(current => {
    chrome.windows.update(current.id, { width: 592, height: 700 }, () => {});
  });
}

function renderText(text) {
  if (!glyphs) return "";
  if (!text) return "";

  const inputLines = text.split(/\r?\n/);
  return inputLines.map(renderLine).join("\n\n");
}

function renderLine(text) {
  if (!glyphs) return "";
  const characters = Array.from(text);
  let height = 1;
  let width = 1;
  glyphs.forEach(glyph => {
    height = Math.max(height, glyph.length);
    glyph.forEach(line => {
      width = Math.max(width, line.length);
    });
  });
  const lines = Array(height).fill("");

  characters.forEach(character => {
    const glyph = glyphs.get(character);
    if (glyph) {
      const glyphWidth = Math.max(...glyph.map(line => line.length), 1);
      const topPadding = height - glyph.length;
      for (let row = 0; row < height; row++) {
        const glyphRow = row - topPadding;
        lines[row] += glyphRow >= 0
          ? (glyph[glyphRow] || "").padEnd(glyphWidth, " ")
          : " ".repeat(glyphWidth);
      }
    } else if (character === " ") {
      const spaceWidth = Math.max(1, Math.floor(width / 4));
      for (let row = 0; row < height; row++) {
        lines[row] += " ".repeat(spaceWidth);
      }
    } else {
      for (let row = 0; row < height; row++) {
        lines[row] += row === Math.floor(height / 2) ? character : "";
      }
    }
  });

  return lines.join("\n");
}

function generate() {
  const text = input.value;
  const result = renderText(text);
  output.textContent = result;
  copyButton.disabled = !result;
  status.textContent = !text.trim() ? "" : fontLoadStatus || "Converted";
}

async function copyResult() {
  if (!output.textContent) return;

  try {
    await navigator.clipboard.writeText(output.textContent);
    status.textContent = "Copied";
  } catch (error) {
    const range = document.createRange();
    range.selectNodeContents(output);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = "Select the text and copy it";
  }
}

copyButton.addEventListener("click", copyResult);
clearButton.addEventListener("click", () => {
  input.value = "";
  output.textContent = "";
  copyButton.disabled = true;
  status.textContent = "";
  input.style.width = "";
  input.style.height = "";
  output.style.width = "";
  output.style.height = "";
  output.parentElement.style.width = "";
  lastTextWidth = 0;
  lastResultWidth = 0;
  const defaultFont = Array.from(fontSelect.options).find(option => option.value === "3-D");
  if (defaultFont) fontSelect.value = "3-D";
  if (defaultFont) loadFont("3-D");
  resetPinnedWindow();
  input.focus();
});
pinButton.addEventListener("click", async () => {
  if (new URL(window.location.href).searchParams.has("pinned")) {
    window.close();
    return;
  }

  try {
    await new Promise((resolve, reject) => {
      chrome.windows.create({
        url: chrome.runtime.getURL("popup.html?pinned=1"),
        type: "popup",
        width: 592,
        height: 700,
        focused: true
      }, window => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
          return;
        }
        resolve(window);
      });
    });

    pinButton.setAttribute("aria-pressed", "true");
    pinButton.title = "Window pinned";
    pinButton.setAttribute("aria-label", "Window pinned");
    window.close();
  } catch (error) {
    status.textContent = "Could not pin the window";
  }
});
input.addEventListener("input", () => {
  if (isComposing) return;
  if (input.value.length > 0) generate();
  else {
    output.textContent = "";
    copyButton.disabled = true;
    status.textContent = "";
  }
});
input.addEventListener("compositionstart", () => {
  isComposing = true;
});
input.addEventListener("compositionend", () => {
  isComposing = false;
  generate();
});
input.addEventListener("keydown", event => {
  if (event.isComposing || isComposing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    clearButton.click();
  }
});

document.addEventListener("keydown", event => {
  if (event.isComposing || isComposing) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
    if (window.getSelection()?.toString()) return;
    copyResult();
  }
});

fontSelect.addEventListener("change", () => {
  loadFont(fontSelect.value);
});

input.value = "";
loadFontList().then(() => {
  loadFont(fontSelect.value);
});
