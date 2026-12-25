# Publish Tibbet to the Microsoft Store

Status: **ready for the account owner.** The repo, PWA, listing copy, screenshots, Store logo, privacy policy, and support URL are in place. The steps below need a Microsoft account and identity verification. They cannot be done by an assistant.

Verified against Microsoft Learn in December 2026:

- Individual and Company developer accounts are both **free**. The account type **cannot be changed** later.
- Microsoft Store packages do **not** need a code-signing certificate. The Store re-signs the package.
- PWABuilder produces two Store packages: a `.msixbundle` and a `.classic.appxbundle`. Upload **both** for the submission.

## 0. Decide the account type

Open https://storedeveloper.microsoft.com and select **Get started for free**.

- **Individual developer:** for publishing under your own name. Needs a Microsoft account, a government-issued photo ID, and a selfie taken on a phone in good light. Free.
- **Company account:** for publishing as JEMA Software Ltd. Needs a work email on the organisation's domain and business verification. Free. (Microsoft removed registration fees for both account types.)

Pick once. To move from Individual to Company later, you must create a new Company account.

## 1. Choose the live PWA URL

- Preview (live now): `https://tibbet-1wdlzq-preview.freebuff.site`
- Production (after publishing production): `https://tibbet-1wdlzq.freebuff.site`

If you want the Store package to use the production URL, publish production in the Sites panel first (or ask in chat) and wait until it loads. Then use the production URL below. Otherwise use the preview URL; it is public and live.

## 2. Reserve the name

1. Sign in to Partner Center: https://partner.microsoft.com/dashboard
2. Open **Apps and games** → **New product** → **MSIX or PWA app**.
3. Enter the name **`Tibbet`** and select **Reserve product name**.
4. If the name is not available, try `Tibbet Tool Deck` or `Tibbet Little Tools`. Keep the app name consistent in the package and listing.

## 3. Copy Product Identity values

Open **Product management** → **Product identity**. Copy these three values into a private note (never commit them or post them in chat):

| Value | Yours |
| --- | --- |
| Package ID | `_fill in_` |
| Publisher ID | `_fill in_` |
| Publisher display name | `_fill in_` |

## 4. Package the PWA with PWABuilder

1. Go to https://www.pwabuilder.com and enter the live PWA URL (preview or production).
2. Select **Start** and wait for the report card to check the site.
3. Select **Package For Stores** → **Windows** → **Generate Package**.
4. Paste the three Product Identity values from step 3.
5. Set the package version to `1.2.0.0` and generate the package.
6. Download and unzip the package folder.

Keep these two files for the submission:

- the generated `.msixbundle`
- the generated `.classic.appxbundle`

Do **not** upload a sideload/test `.msix`; Partner Center rejects it.

What PWABuilder should find: HTTPS, `manifest.webmanifest` with name, icons (192, 512, maskable 512), ten 1440×900 screenshots, four shortcuts, `display: standalone`, a registered service worker (`/sw.js`), and a 200 response for `start_url` (`/`). All of these were verified on the live preview.

## 5. Create the submission

In Partner Center, open your reserved Tibbet product and select **Start submission**.

### Packages

1. Upload both the `.msixbundle` and the `.classic.appxbundle`.
2. Wait for validation.
3. If validation complains about identity or display name, check that the name in PWABuilder matches the reserved name, and that the Package ID, Publisher ID, and Publisher display name match Product Identity exactly. Regenerate the package if needed.

### Properties

- Category: **Productivity** (or the closest productivity/utilities category shown).
- Let Partner Center detect Windows desktop support from the package.
- If asked for system requirements, use the defaults from the package.

### Age rating

Complete the IARC questionnaire. Answers for Tibbet: no ads, no in-app purchases, no shared user-generated content, no data collection or sharing by Tibbet, no mature content. It should land at Everyone / 3+.

### Store listing

Use [store-listing.md](store-listing.md). Copy these values:

- **Display name:** `Tibbet — little tools that feel good`
- **Short description:** from `store-listing.md`.
- **Description and product features:** from `store-listing.md`.
- **Screenshots:** upload `store-assets/screenshots/01-tibbet-home.png` through `10-grab-text.png` in order (PNG, 1440 × 900). Microsoft Store requires PNG for screenshots; do not use the JPEG copies from `public/screenshots/`. Ten is the Store maximum, so upload all ten.
- **Store logo:** `store-assets/store-logo-300.png` (300 × 300 PNG).
- **Website:** your live PWA URL.
- **Privacy policy URL:** `<PWA_URL>/privacy`. The policy text is in [privacy-policy.md](privacy-policy.md) and at `/privacy` in the app.
- **Support URL:** `https://github.com/JamesEdwardMcGee/tibbet/issues` (or `<PWA_URL>/support`).
- **What's new:** from `store-listing.md`.
- **Pricing:** Free; no trial, no IAP, no ads.
- **Markets:** your choice; all markets works.

### Notes for certification (optional)

> Tibbet is a static PWA. No sign-in, no purchases, no ads, and no Tibbet server. Text, image, screenshot text, snippet, macro, and note tools run in the browser on the device. Grab Text uses a text reader bundled with the app, so screenshots are never uploaded. Read To Me uses the browser's built-in speech voices. Dictate asks for microphone access when the user presses Start listening. By default it uses the browser's speech recognition; Edge and Chrome usually send audio to the browser maker's speech service. If the user chooses to add their own Groq API key, Dictate records audio and sends it only to Groq's speech-to-text service (api.groq.com) under the Groq Privacy Policy (https://groq.com/privacy-policy); the key is kept in local storage and Tibbet does not receive it. Island opens an always-on-top timer and note window with Document Picture-in-Picture where supported, and a small normal window otherwise.

## 6. Review and submit

1. Open **Review submission** and fix anything flagged (missing screenshot, age rating, pricing, or package).
2. Select **Submit for certification** (wording may vary slightly).
3. Certification usually takes hours to a few business days. Watch for email and the Partner Center status.
4. If rejected, read the report, fix the item, and resubmit. Common issues are identity/display-name mismatches or a missing privacy policy URL.

## 7. After it is live

- Store users get site changes on the next app launch. You do not need a new package for normal app updates.
- A change to `manifest.webmanifest` (name, icons, colours, start URL) needs a new package and a new submission with a higher version (for example `1.2.1.0`).
- Keep the production site published. If the preview URL was used in the package, keep preview published too.
- Re-run `npm run build` and deploy `dist/` after app changes.

## Checklist

- [ ] Account type chosen and developer account verified
- [ ] PWA URL chosen (preview or production) and loads
- [ ] Name `Tibbet` reserved in Partner Center
- [ ] Package ID, Publisher ID, Publisher display name copied
- [ ] PWABuilder package generated (`.msixbundle` + `.classic.appxbundle`)
- [ ] Packages uploaded and validated
- [ ] Category, age rating, and listing completed from `store-listing.md`
- [ ] Ten PNG screenshots and the 300×300 Store logo uploaded
- [ ] Privacy policy URL and support URL added
- [ ] Pricing set to Free, markets selected
- [ ] Submitted for certification

## Not done yet (account owner required)

- Creating the Partner Center developer account and identity verification
- Reserving the name and copying Product Identity values
- Generating the packages with PWABuilder
- Uploading packages, completing the listing, and submitting

PWABuilder and Partner Center were not run from this workspace because they need those account-only values.
