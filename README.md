# MediShelf

MediShelf helps families keep track of the medicines already sitting at home — where each strip or bottle is kept, when it expires, when opened eye drops or syrups go bad, and what each pack is actually for.

Most medication apps are built around daily pill alarms for one person. MediShelf focuses on the shared household problem: knowing what is in the bedroom drawer, kitchen cabinet, or fridge before anyone buys a second strip or picks up an expired bottle.

> **Safety note:** MediShelf only shares general, sourced reference notes for medicines you already own. It never recommends medicines from symptoms or suggests doses. Always check with a doctor or pharmacist before taking anything. (Emergency helpline in India: **112**.)

---

## What it does

- **Home overview:** Shows low-stock and expiring packs, countdowns for opened eye drops and syrups (e.g., 28-day limit after opening), duplicate-salt warnings (such as keeping both *Dolo 650* and *Combiflam*), and recent changes across the family.
- **Room-by-room cabinet:** Organizes packs by storage place (Kitchen cabinet, Bedroom drawer, Fridge door, Travel pouch, or custom places) with drag-and-drop moving, storage condition alerts (heat/steam vs. 2–8 °C fridge), and a Disposal bag for expired packs.
- **Barcode & QR scanner:** Scans medicine boxes via camera or uploaded image (`BarcodeDetector` with `@zxing/library` fallback and GS1 expiry parsing), checks local household memory, OpenFDA, and OpenFoodFacts, and remembers new scans for everyone in the household.
- **Plain-language medicine info:** Includes curated MedlinePlus summaries for 22 everyday salts, maps 83 Indian and global brand names (like *Dolo*, *Crocin*, *Acemiz*, *Pan D*, *Volini*) to their active salts, and falls back to live OpenFDA and NIH NLM RxTerms lookups.
- **Shopping list with PNG export:** Builds a restock list from low/expired items plus custom entries, and exports a clean shopping-list image for copying or sharing on WhatsApp.
- **Shelf check & fridge print sheet:** Lets you audit one shelf at a time with a swipeable card deck, or print a clean room-by-room sheet to stick on a cupboard or fridge door.
- **Bilingual & elder-friendly:** Full **English** and **हिन्दी** support, Read Aloud (`en-IN` / `hi-IN`), **Easy mode** with simplified cards, and `A / A+ / A++` text scaling.
- **Multi-device family sync:** Connects family members via Google Sign-In, Email/Username, or a 6-character household code synced in real time through Firebase Auth and Cloud Firestore.

---

## Running it locally

There is no build step, bundler, or `node_modules` install required. Just serve the folder over `http://localhost` (opening `index.html` over `file://` blocks camera scanning and Firebase auth popups):

```bash
# Python
python -m http.server 5500

# or Node
npx serve .
```

Then open `http://localhost:5500` in your browser. You can click **Open sample home** on the landing page (or use demo code `AZSH57`) to explore a pre-filled sample cabinet without creating an account.

---

## Firebase setup (for auth & cloud sync)

Firebase client keys live in `firebase-config.js` (`window.MEDISHELF_FIREBASE`). If you point it at your own Firebase project:

1. In **Firebase Console → Authentication → Sign-in method**, enable:
   - **Google**
   - **Email/Password**
   - **Anonymous** (used for one-step joining via a 6-character family code)
2. Under **Authentication → Settings → Authorized domains**, add your local/hosted domain (for example `localhost` or your Vercel domain).
3. Enable **Cloud Firestore** with rules allowing authenticated access to these collections:
   - `users/{uid}` — maps a user to their household (`hhId`)
   - `households/{hhId}` — stores household state, members, logs, settings, and learned barcodes
   - `codes/{code}` — maps 6-character family codes to `hhId`
   - `barcodes/{digits}` — shared barcode lookups

---

## Project files

| File | Role |
| --- | --- |
| `index.html` | Page shell, Google Fonts, CDN scripts (GSAP, Lenis, ZXing), headers, modal dialog, and mobile bottom dock |
| `styles.css` | Color/typography tokens, responsive layouts for mobile and desktop, custom green `+` cursor, and print styles |
| `app.js` | Application state, routing, Firebase sync, safety checks, EN/हिन्दी translations, barcode scanner, live API search, 3D hero/background canvases, and event handling |
| `data.js` | Curated bilingual salt summaries (`REFERENCES`), quick-fill packs (`PRESETS`), Indian brand-to-salt table (`BRAND_SALTS`), sample household data, and starter barcodes |
| `art.js` | Inline SVG artwork for tablet strips, syrup/drop bottles, sachets, ointment tubes, and storage rooms |
| `firebase-config.js` | Public Firebase project configuration |
| `assets/` | Static images used on the landing page and featured stock cards |

---

## Data & third-party libraries

- **Reference & lookup sources:** MedlinePlus (U.S. National Library of Medicine), OpenFDA Drug Label API, NIH NLM RxTerms, OpenFoodFacts
- **Frontend libraries (loaded via CDN):** Firebase JS SDK v13.5.1, `@zxing/library` v0.21.3, GSAP + ScrollTrigger v3.12.5, Lenis v1.1.18
