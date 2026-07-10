# AO3 Wrapped

Your year on [Archive of Our Own](https://archiveofourown.org), wrapped up like
Spotify Wrapped. A browser extension quietly records the fics you read as you
read them, then turns your reading into a shareable recap: top fandoms, your
number one ship, favorite tropes, words read, and your reader type.

Built for the Hack Club "Frictionless" jam.

## The problem

AO3 has no "year in review." Your reading history exists, but it is a plain
paginated list with no stats, no top ships, no totals. If you want to know what
you actually read this year you have to scroll and count by hand. AO3 also has
no API and no data export, and it rate-limits anything that tries to bulk-read
your history.

## How it works

Instead of scraping your history page, AO3 Wrapped records each fic **as you
read it**. When you open a work and stay on it for at least a minute, the
extension reads the work's metadata (fandoms, ships, characters, tags, rating,
word count) straight from the page you are already looking at and saves it
locally. No bulk requests, no rate-limit problems, nothing to trigger.

- **Effortless.** You just read AO3 normally. Fics you click into and bounce
  from within a minute are ignored, so your recap only reflects what you
  actually read.
- **Private.** Everything is stored in your browser with `storage.local`.
  Nothing is ever uploaded. There is no server.
- **Yours to move.** Export your data to a file and import it back on another
  computer with the extension installed.

## The 3 quality-of-life improvements

1. **Passive tracking** - your reading is recorded automatically, with zero
   manual logging and no scraping.
2. **Automatic Wrapped** - one click turns the log into a recap (top ships,
   fandoms, tropes, words read, reader archetype).
3. **Shareable cards** - one tap saves your Wrapped as an image to post.

## Install

This is a desktop browser extension. Load it unpacked from this folder.

### Chrome / Edge
1. Go to `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select this `frictionless` folder
4. Open any AO3 work and read. Click the extension icon to see your stats.

### Firefox
1. Go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on** and pick `manifest.json` in this folder
3. Open any AO3 work and read. Click the extension icon to see your stats.

## Try it without reading anything first

Install the extension, click its icon, and choose **Open my Wrapped**. On the
empty screen click **See a demo Wrapped** to run it on the included
`sample-data.json`.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension config (Manifest V3, Chrome + Firefox) |
| `content.js` | Records a work after a minute of reading |
| `stats.js` | Turns the reading log into Wrapped stats |
| `wrapped.html` / `wrapped.js` | The Wrapped story + image share |
| `popup.html` / `popup.js` | Dashboard, open Wrapped, export/import |
| `style.css` | Shared styles |
| `sample-data.json` | Demo data |

## Later versions

For now this is a desktop browser extension and nothing more. Things that might
come later live in [IDEAS.md](IDEAS.md): connecting your AO3 account, an
optional Frictionless account to sync across devices, a mobile reading path
(Firefox for Android, an iOS wrapper), and a hosted page for viewing a Wrapped
without installing anything.

## Credit

The "record as you read" tracking approach is inspired by
[tr1l0byte/ao3wrapped](https://github.com/tr1l0byte/ao3wrapped). This is a fresh
implementation with richer metadata capture, a dwell-time filter, a full slide
recap, and image sharing.

## Privacy

All data lives on your device. The extension makes no network requests and has
no analytics. Clearing it (popup - **Clear all data**) removes everything.
