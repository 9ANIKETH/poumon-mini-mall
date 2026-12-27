<div align="center">
  <img src="poumon_mini_mall/public/images/poumon-logo-circle.png" alt="Poumon Mini Mall Logo" width="96" height="96" />
  <h1>পৌমন মিনি মল — Poumon Mini Mall Retail POS</h1>
  <p>
    <strong>Offline-First Smart Retail POS, FEFO Inventory, GST Invoicing &amp; Trilingual Voice AI Copilot</strong>
  </p>
  <p>
    <img src="https://img.shields.io/badge/JavaScript-ES2023%20%2F%20JSX-F7DF1E?style=flat-square&logo=javascript&logoColor=000" alt="JavaScript" />
    <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=000" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=fff" alt="Vite 8" />
    <img src="https://img.shields.io/badge/CSS3-Day%20%26%20Night-1572B6?style=flat-square&logo=css3&logoColor=fff" alt="CSS3" />
    <img src="https://img.shields.io/badge/Node.js-SQLite%20API-339933?style=flat-square&logo=nodedotjs&logoColor=fff" alt="Node.js" />
    <img src="https://img.shields.io/badge/SQL-SQLite%20DB-003B57?style=flat-square&logo=sqlite&logoColor=fff" alt="SQLite" />
    <img src="https://img.shields.io/badge/Java-Android%20Bridges-ED8B00?style=flat-square&logo=openjdk&logoColor=fff" alt="Java" />
    <img src="https://img.shields.io/badge/Capacitor-9.2%20APK-119EFF?style=flat-square&logo=capacitor&logoColor=fff" alt="Capacitor 9" />
    <img src="https://img.shields.io/badge/Poumon%20AI-EN%20%7C%20%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%20%7C%20%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80-C81E2B?style=flat-square" alt="Trilingual AI" />
  </p>
  <p>
    <a href="https://github.com/9ANIKETH/poumon-mini-mall/releases/download/v1.0.0/Poumon-Mini-Mall-v1.0.0.apk">
      <img src="https://img.shields.io/badge/Download%20Test%20APK-v1.0.0%20(8.78%20MB)-0C831F?style=for-the-badge&logo=android&logoColor=white" alt="Download Test APK" />
    </a>
  </p>
</div>

---

## About Poumon Mini Mall (`পৌমন মিনি মল`)

> **Poumon Mini Mall Retail POS** is a next-generation, offline-first point-of-sale and store intelligence platform built for real-world Indian retail stores and mini-malls. Designed for speed at the billing counter, it unifies **GST-compliant thermal & A4 invoicing**, **FEFO (First-Expired, First-Out) batch inventory**, **live P&L analytics**, and a **trilingual voice-controlled AI Copilot** that understands **English, Bengali (বাংলা / Banglish), and Hindi (हिन्दी / Hinglish)** — enabling store owners to create bills, update stock, switch themes, and print receipts completely hands-free.

### Android Test APK (`Poumon-Mini-Mall-v1.0.0.apk`)
Ready to test on any Android device without setting up a dev environment:
- **Direct GitHub Release Download:** [`Poumon-Mini-Mall-v1.0.0.apk` (8.78 MB)](https://github.com/9ANIKETH/poumon-mini-mall/releases/download/v1.0.0/Poumon-Mini-Mall-v1.0.0.apk)
- **Repository Copy:** [`releases/Poumon-Mini-Mall-v1.0.0.apk`](releases/Poumon-Mini-Mall-v1.0.0.apk)
- **Permissions Included:** Microphone (Voice AI), Camera (Barcode Scanner), Bluetooth / USB (ESC/POS Thermal Printer), and Storage (PDF/CSV/JSON Exports).

---

## Code Highlights

### 1. Trilingual Voice-to-Bill NLP Parser (`poumon_mini_mall/src/utils/aiAppController.js`)
Parses multi-item spoken billing commands across English, Bengali, Banglish, Hindi, and Hinglish into structured POS actions with zero latency:

```javascript
// Example: "2ta doodh ar 3ta dim er bill banau cash e 10% char dao"
//       -> { type: "CREATE_AND_SAVE_BILL", items: [2x Milk, 3x Eggs], paymentMode: "Cash", discount: { mode: "pct", value: 10 } }
export function parseAppCommand(rawText = "", ctx = {}, preferredLang = "auto") {
  const items = extractCartItemsFromSpeech(rawText, ctx.products);
  const meta = extractBillMeta(rawText); // Extracts Cash/UPI, % or flat ₹ discount, customer & phone
  if (wantsMakeOrSaveBill && (items.length > 0 || ctx?.cartSummary?.itemCount > 0)) {
    return { type: "CREATE_AND_SAVE_BILL", items, ...meta };
  }
  return null;
}
```

### 2. Native Android Voice & Export Bridge (`poumon_mini_mall/android/.../MainActivity.java`)
Bridges web JavaScript directly to Android's hardware `SpeechRecognizer`, `TextToSpeech`, `PrintManager`, and `MediaStore.Downloads`:

```java
@JavascriptInterface
public void speak(final String text, final String localeTag, final float rate, final float pitch) {
  runOnUiThread(() -> {
    tts.setLanguage(Locale.forLanguageTag(localeTag));
    tts.setSpeechRate(rate);
    tts.setPitch(pitch);
    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "poumon_tts");
  });
}
```

### 3. Offline-First SQLite Store Sync (`poumon_mini_mall/server/sqliteDb.js`)
Persists products, FEFO expiry batches, walk-in/stock-in/online bills, and store settings to local `poumon.db`:

```sql
CREATE TABLE IF NOT EXISTS kv_store (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

---

## Languages &amp; Tech Stack

| Layer | Languages &amp; Technologies Used | Role in Poumon Mini Mall |
| :--- | :--- | :--- |
| **Frontend UI** | **JavaScript (ES Modules / JSX)**, **HTML5**, **CSS3** | Core POS interface, Day/Night themes, thermal/A4 receipt &amp; print stylesheets |
| **UI Frameworks &amp; Motion** | **React 19**, **Framer Motion 15**, **Lucide React**, **QRCode.react** | Reactive state, 60fps spring transitions, icons &amp; UPI QR generation |
| **Build &amp; Tooling** | **Vite 8**, **Oxlint** | Fast HMR dev server, production bundling &amp; static linting |
| **Backend &amp; Storage** | **Node.js**, **SQL (SQLite — `poumon.db`)**, **JSON** | Local persistence (`server/sqliteDb.js`), FEFO batches, bills &amp; backups |
| **Android Native** | **Java**, **XML**, **Gradle (Groovy)**, **Capacitor 9** | `MainActivity.java` bridges (`AndroidVoice`, `AndroidExport`), permissions &amp; APK build |
| **AI &amp; Voice NLP** | **English**, **Bengali (বাংলা / Banglish)**, **Hindi (हिन्दी / Hinglish)** | Trilingual voice/chat app control, Voxora Neural TTS &amp; Cloud/Local RAG |

---

## Live Demo Clips

| Storefront &amp; Quick Billing | All Bills Hub &amp; Export | GST Receipt &amp; Thermal Print |
| :---: | :---: | :---: |
| <img src="docs/gifs/01-storefront-home.gif" alt="Storefront Home Demo" width="230" /> | <img src="docs/gifs/02-bills-hub-export.gif" alt="Bills Hub & Export Demo" width="230" /> | <img src="docs/gifs/03-gst-invoice-print.gif" alt="GST Tax Invoice Demo" width="230" /> |
| Golden header, live Kolkata weather, seasonal tabs, Offer Suggestions &amp; Quick Billing grid. | Walk-In, Stock-In &amp; Online ledger, separated Bill Detail View &amp; `PDF/XLS/CSV/JSON/TXT` export. | Live draft cart, `%`/`₹` discount, `58mm`/`80mm`/`A4` GST invoice, UPI QR &amp; Code-128 barcode. |

| Live Analytics &amp; Mirrored Chart | Profile, Alerts &amp; Preferences |
| :---: | :---: |
| <img src="docs/gifs/04-reports-analytics.gif" alt="Reports & Mirrored Stock Chart Demo" width="230" /> | <img src="docs/gifs/05-profile-settings.gif" alt="Profile & Settings Demo" width="230" /> |
| Real-time `Sales vs Cost` mirrored trend chart, KPI cards, Top Brands &amp; Payment Split. | Store GSTIN details, Day/Night/Auto mode, Low Stock &amp; Expiry thresholds &amp; JSON backup. |

---

## Key Features

### 1. Fast Counter Billing &amp; GST Tax Invoices
- **Instant Cart &amp; Discount Engine:** Percentage (`%`) or flat (`₹`) discounts, optional ₹1 round-off, `UPI` &amp; `Cash` payment modes, and customer name/phone capture.
- **Thermal &amp; A4 Receipts:** Live crisp paper-white preview across **80mm Thermal**, **58mm Thermal**, and **A4 Invoice** layouts with **UPI Payment QR** and **Code-128 Barcode**.
- **Thermal-Only Direct Printing:** `Print Receipt` prints directly to connected **USB, Internet/LAN, or Bluetooth ESC/POS thermal printers** (prompts to connect a printer when none is attached), while `Save PDF` and **WhatsApp** share handle digital copies.

### 2. FEFO Inventory &amp; Smart Product Lookup
- **FEFO Batch Expiry Tracking:** Adding stock for an existing SKU appends a new dated batch; billing automatically deducts from the earliest-expiring batch first.
- **Two-Way Name ↔ Barcode Auto-Fill:** Typing an item name auto-fills its SKU/barcode (local DB + Open Food Facts lookup), and scanning/typing a barcode auto-fills the product name, unit, and price.
- **5-Match Auto Product Photo Picker:** Automatically fetches up to **5 unique product photos** (Open Food Facts + Wikimedia Commons + local fallback) for one-tap selection, alongside manual image upload.
- **Flexible Views:** Switch seamlessly between **List**, **Grid**, and **Table** views with `All / GST / No GST / Exp` filters and a department rail.

### 3. All Bills Hub &amp; Store Analytics
- **Unified Ledger:** Separates **Walk-In Sales**, **Stock-In (Supplier)** purchases, and **Online Orders** (Blinkit, Swiggy Instamart, Zepto, etc.) with a dedicated Bill Detail View.
- **Multi-Format Export:** Export bills or inventory reports as **PDF**, **Excel (`.xls`)**, **CSV**, **JSON**, or **Text (`.txt`)** — with native Android Download/Share support.
- **Live P&amp;L &amp; Mirrored Stock Chart:** Tracks Gross Sales, Net Profit, COGS, GST Liability (`CGST + SGST` slabs), Payment Split, and Market Rate vs Store Price savings.

### 4. Poumon AI — Integrated Voice &amp; App-Control Copilot
Poumon AI operates as a **full-app POS controller** across both **Text Chat** and **Live Voice Conversation Mode**, accurately understanding **English**, **Bengali (বাংলা)**, **Banglish**, **Hindi (हिन्दी)**, and **Hinglish**:

```text
Voice / Text Input
   └─▶ nlpLang.js (Detects EN / বাংলা / Banglish / हिन्दी / Hinglish)
         ├─▶ aiAppController.js (0ms NLP command & multi-item parser)
         │     └─▶ App.jsx handleAiAppCommand() (Cart, FEFO Bill, Price/Stock, Theme, Nav, Print)
         └─▶ storeRagEngine.js (Live store RAG + <<<ACTION:{...}>>> structured LLM bridge)
               └─▶ voxoraVoice.js (Voxora Neural Female MP3 ──▶ Android TextToSpeech fallback)
```

| Control Domain | Example Spoken / Typed Commands (EN / বাংলা / Banglish / हिन्दी) | Executed Action |
| :--- | :--- | :--- |
| **Voice Billing (All-in-One)** | `"Make a bill for 2 milk and 1 bread for Rahul in cash with 5% discount"`<br>`"২টো দুধ আর ১টা ব্রেডের বিল বানাও ক্যাশে"` / `"2 doodh aur 1 bread ka bill banao"` | Parses items + qty, customer, payment (`UPI`/`Cash`) &amp; discount, deducts FEFO stock, saves invoice &amp; opens receipt |
| **Cart &amp; Discounts** | `"পাঁচটা ডিম আর ২টো দুধ বিলে দাও"`, `"Remove milk from cart"`, `"Clear cart"`, `"Give 50 rupees discount"` | Adds/removes items, updates `%` or flat `₹` discount, or clears cart |
| **Customer &amp; Payment** | `"Customer name Priya phone 9876543210 UPI"`, `"Payment cash"` | Updates active customer, mobile number &amp; payment mode |
| **Price &amp; Stock Updates** | `"Set milk price to 30"`, `"milk er dam 30 taka koro"`, `"Add 20 stock to milk"` | Updates product price or appends a new FEFO stock batch |
| **Thermal Print &amp; Bills** | `"Open bill 0104"`, `"Print receipt"` | Opens invoice or prints via connected USB / Internet / Bluetooth thermal printer |
| **Navigation &amp; Modals** | `"Open reports"`, `"Open inventory"`, `"Add new product"`, `"Scan barcode"`, `"Set offer"` | Switches tabs or opens Add Item, Scanner &amp; Offer Builder sheets |
| **Theme &amp; Preferences** | `"Dark mode on"`, `"Day mode"`, `"Auto theme"`, `"Round off on"`, `"Auto print off"` | Switches Day/Night/Auto theme or toggles billing settings |
| **Store Q&amp;A &amp; Math** | `"Today's sales koto ache?"`, `"Expiring soon"`, `"Low stock"`, `"GST report"`, `"18% of 1250"` | Answers from live SQLite store state without altering data |

- **Human Turn-Taking &amp; Voice Output:** Recognizes natural pause cues (`"wait"`, `"দাঁড়াও"`, `"रुको"`), waits on trailing connectors (`"and"`, `"আর"`, `"और"`), animates an RMS-reactive orb, and speaks via **Voxora Neural Female voices** (`Tanishaa`, `Swara`, `Neerja`) with native Android `TextToSpeech` &amp; `SpeechRecognizer` fallback plus a built-in **Test Speaker** check.

### 5. Offline-First Storage &amp; Android APK
- **Local SQLite Persistence:** Syncs products, FEFO batches, walk-in/stock-in/online bills, categories, tabs, and settings to `poumon_mini_mall/data/poumon.db` with `localStorage` fallback.
- **WhatsApp-Style Backup &amp; Restore:** Single-click full JSON store backup and instant restore.
- **Day / Night / Auto Theme:** Full light/dark theme switching with high-contrast surfaces and responsive mobile-first shell.

---

## Project Structure

```text
app/
├── poumon_mini_mall/            # Main React 19 + Vite 8 + Capacitor Android application
│   ├── android/                 # Native Android project (AndroidVoice & AndroidExport bridges)
│   ├── data/poumon.db           # Local SQLite database (auto-created on server start)
│   ├── public/                  # Storefront hero, circular crest, product images & 3D studio icons
│   ├── server/sqliteDb.js       # Express + better-sqlite3 local persistence API (port 5174)
│   └── src/
│       ├── components/          # BillsHub, ReportsDashboard, StaffChatbotModal, ThermalReceipt, etc.
│       ├── utils/               # aiAppController, storeRagEngine, nlpLang, voxoraVoice, escPosPrinter, etc.
│       └── App.jsx              # Core POS state, billing engine, FEFO batches & modals
├── docs/gifs/                   # Feature demo GIF clips converted from demo.mp4
├── demo.mp4                     # Full walkthrough video
├── পৌমন মিনি মল.apk             # Prebuilt Capacitor Android debug APK
└── README.md                    # Project documentation
```

---

## Quick Start

### 1. Run Locally (Web + SQLite Backend)

```bash
cd poumon_mini_mall
npm install
```

Start the local SQLite database server (`http://127.0.0.1:5174`):

```bash
node server/sqliteDb.js
```

In a second terminal, start the Vite development server (`http://localhost:5173`):

```bash
npm run dev -- --port 5173
```

### 2. Optional AI Configuration

Create `poumon_mini_mall/.env` (never commit real keys) to enable cloud LLM RAG alongside the built-in offline engine:

```env
VITE_DEEPSEEK_API_KEY=your_api_key_here
VITE_DEEPSEEK_MODEL=gemini-3.5-flash-lite
```

### 3. Build Android APK

```bash
cd poumon_mini_mall
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The generated APK is output to `poumon_mini_mall/android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Support &amp; Author

- **Developer:** Aniketh Dey
- **Email:** [deyaniketh320@gmail.com](mailto:deyaniketh320@gmail.com)
- **App:** পৌমন মিনি মল (Poumon Mini Mall Retail POS)
