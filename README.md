# LinkedIn Candidate Scraper

A Chrome extension that automatically collects candidate information when you visit LinkedIn profile pages.

## Features

- **Auto-collection**: When you visit a LinkedIn profile (`linkedin.com/in/username`), the extension extracts and saves:
  - Name
  - Headline
  - Location
  - About section
  - Work experience (title, company, duration, description)
  - Education (school, degree, duration)
  - Skills

- **Popup dashboard**: View all collected profiles in the extension popup
- **Export to CSV**: Download collected data for use in spreadsheets or ATS systems
- **Visual feedback**: A brief "Profile collected" badge appears when data is saved

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in the top-right)
3. Click **Load unpacked**
4. Select the `linkedin-scraper-extension` folder

## Usage

1. Log in to LinkedIn in your browser (if not already)
2. Visit any LinkedIn profile (e.g., `https://www.linkedin.com/in/username`)
3. Wait a few seconds for the page to load — the extension will automatically collect the profile data
4. Click the extension icon to view collected profiles, export to CSV, or clear data

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension configuration (Manifest V3) |
| `content.js` | Runs on LinkedIn profile pages; extracts and saves data |
| `popup.html` | Popup UI |
| `popup.css` | Popup styles |
| `popup.js` | Popup logic (view, export, clear) |

## Data Storage

Collected profiles are stored locally in Chrome using `chrome.storage.local`. Data stays on your device and is not sent anywhere.

## Notes

- **LinkedIn DOM changes**: LinkedIn frequently updates their page structure. If extraction stops working, the selectors in `content.js` may need to be updated.
- **Rate limiting**: Be respectful when browsing. Avoid rapid profile visits to reduce the risk of LinkedIn restrictions.
- **Terms of Service**: Review LinkedIn's Terms of Service and use this extension responsibly for personal recruitment or research purposes.

## Optional: Add Icons

To add custom icons, create an `icons` folder with:
- `icon16.png` (16×16)
- `icon48.png` (48×48)
- `icon128.png` (128×128)

Then add to `manifest.json`:

```json
"action": {
  "default_popup": "popup.html",
  "default_icon": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
},
"icons": {
  "16": "icons/icon16.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
}
```
