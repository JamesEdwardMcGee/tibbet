# Tibbet Privacy Policy

**Last updated:** 25 December 2026

Tibbet is made by James McGee. This policy explains what Tibbet does with your information. In short: Tibbet does not collect, store, sell, or share your personal data.

Published version: https://tibbet-1wdlzq-preview.freebuff.site/privacy (production: https://tibbet-1wdlzq.freebuff.site/privacy)

## The short version

Tibbet has no accounts, no ads, no analytics, and no tracking. We do not run a server that receives your text, images, notes, or snippets. The tools run on your device, and files and notes stay in your browser.

## What stays on your device

- **Clean Paste** reads and tidies text in the open window. The text is not saved.
- **Desk Dial** keeps your last timer length, sound choice, and notification permission in local storage.
- **Privacy Blur** and **Drop Chute** read images into memory, edit them on a canvas, and save a copy only when you press Save. Images are never uploaded.
- **Grab Text** reads words from screenshots with a text reader (Tesseract) bundled with Tibbet. The screenshot and the words stay in memory and are never uploaded. See “Grab Text and your screenshots” below.
- **Read To Me** passes your text to your browser's or operating system's speech engine. Tibbet does not receive or record your text or audio.
- **Snippets** saves your snippets, and Clean Paste saves your recipe choices, in the local storage of this browser or app on this device.
- **Dictate** saves your transcript as a draft in local storage. If you add your own Groq API key, the key is saved in local storage in this browser or app. When you press Save to Snippets, the text joins your snippets on this device. See “Dictate and your speech service” below for how speech recognition works.
- **Island** keeps its timer and pinned note in local storage, so they are there next time.
- **Macro Deck** saves your macros in local storage. When you press Run, it copies the text you chose and opens the links and email drafts you set up in new tabs.

You can remove this local data at any time. In a browser, clear the site data for Tibbet. In the desktop or Store app, uninstall the app or clear its app data. Snippets are not backed up anywhere, so keep your own copy of anything important.

## Read To Me and your voice engine

Read To Me asks your browser or operating system to read text aloud. Many voices work on your device. Some browser voices use an internet service run by the browser maker. The voice list marks on-device voices. Pick a voice marked "on device" for private text.

## Dictate and your speech service

By default, Dictate uses the speech recognition built into your browser. In Microsoft Edge and Google Chrome, speech recognition usually sends audio to the browser maker's speech service to turn it into text. That audio is handled by the browser maker under its own privacy policy. Firefox 160 and later do speech recognition on your device, and other browsers follow their own speech settings. Tibbet does not receive, keep, or send your audio or transcript. If you do not want audio to leave your device, use a browser that does speech recognition on your device. Voice typing needs a microphone, and some browsers also need an internet connection.

If you add your own Groq API key, Dictate switches to Groq voice. While you listen, Tibbet records audio from your microphone in this browser and sends it with your key to Groq's speech-to-text service at api.groq.com. Groq turns the audio into text under the Groq Privacy Policy (https://groq.com/privacy-policy). Tibbet has no server and never receives your key, audio, or transcript. The key stays in local storage in this browser or app, is sent only to Groq, and is removed when you press Remove key or clear site data. Groq bills your Groq account for the requests you make, with a minimum billed length of 10 seconds per request. Remove the key at any time to return to browser speech. Groq voice needs an internet connection and a browser that can record audio.

## Grab Text and your screenshots

Grab Text uses a text reader (Tesseract) bundled with Tibbet. It reads English words from screenshots on your device. The screenshot and the words it finds are not sent to Tibbet or any other service. The first time you use Grab Text, the browser downloads the reader files from this website and keeps a copy for offline use. After that, Grab Text works without a connection.

## Clipboard

Tibbet reads or writes your clipboard only when you press Paste, Copy, or Run (in Macro Deck). The clipboard is used for that action only.

## Notifications

If you enable **Desktop alert** in Desk Dial, the app asks your browser for notification permission. Notifications are created on your device when a timer ends. Tibbet has no push server.

## Offline cache

Tibbet uses a service worker and browser cache to keep the app's own files available offline. This cache contains app files, including the Grab Text reader files, not your text or images.

## Website, Store, and hosting

This website is a static app. Its hosting provider may keep standard server logs, such as an IP address and browser type, to deliver and protect the service. We do not use those logs to identify you. If you install Tibbet from the Microsoft Store, Microsoft handles the download and any purchase under the Microsoft privacy statement.

## Public issue tracker

Support requests go through GitHub Issues at https://github.com/JamesEdwardMcGee/tibbet/issues. GitHub processes anything you post there under GitHub's privacy policy. Please do not post private text, images, or personal details in a public issue.

## Children

Tibbet is a general-purpose tool. It is not directed at children under 13, and we do not knowingly collect data from anyone.

## Changes and contact

If this policy changes, the new version will appear on this page with a new date. Questions or requests can go through the Support page or the public issue tracker.
