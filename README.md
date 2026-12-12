# ASCII ART Extension

The **ASCII ART** extension converts text into ASCII artwork using the bundled `data/ASCII.txt` database.


## Load in Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on**.
3. Select `manifest.json` from this folder.

## Load in Chrome, Edge, Brave, or Opera

1. Open the browser extensions page.
2. Enable Developer mode.
3. Click **Load unpacked**.
4. Select this extension folder.

Safari requires converting the folder into a Safari Web Extension in Xcode.

The popup accepts up to 100 characters and loads the bundled font collection from `data/ASCII.txt`. It does not make network requests. Choose any font from the font list before converting.

Keyboard shortcuts:
- `Ctrl+C` or `Cmd+C`: copy when the result is focused or selected.
- `Escape`: clear the input and result.

The pin button opens the popup in a separate browser window that remains visible while you use other tabs. It uses in-memory state only and does not store personal data.

<img width="2000" height="2000" alt="icon" src="https://github.com/user-attachments/assets/4c348fa3-9843-4333-b82e-71cb94c3407d" />
<img width="535" height="556" alt="ASCII-ART1" src="https://github.com/user-attachments/assets/22e38213-d78a-4ac3-b2c4-2ba13bc95fed" />
