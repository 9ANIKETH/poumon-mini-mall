// Poumon AI — Trilingual NLP App-Control Engine (English / Bengali / Banglish / Hindi / Hinglish)
// Parses spoken or typed natural commands accurately so Poumon AI can control the ENTIRE POS app:
//   - Multi-item voice billing ("make a bill for 2 milk and 1 bread for Rahul in cash with 5% discount")
//   - Add / remove / clear cart items
//   - Set customer name, phone, payment mode (UPI / Cash), % or ₹ flat discount
//   - Save / generate bill directly (with FEFO stock deduction & instant receipt view)
//   - Open / print bill (respecting thermal printer check)
//   - Update product price or add stock qty
//   - Navigation (home, categories/inventory, bills, reports, profile/settings, cart/print)
//   - Modals (Add Product, Barcode Scanner, Offer Builder)
//   - Theme (Day / Night / Auto) & Settings toggles (roundOff, autoPrint)

import { detectNlpLanguage } from "./nlpLang.js";

const NUMBER_WORDS = {
  // English
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, dozen: 12,
  // Banglish / Bengali romanized
  ek: 1, ekta: 1, ekti: 1, ekhan: 1, du: 2, dui: 2, duto: 2, duti: 2,
  tin: 3, tinta: 3, tinti: 3, char: 4, charta: 4, charti: 4,
  panch: 5, pach: 5, panchta: 5, pachta: 5, choy: 6, choyta: 6,
  sat: 7, shat: 7, satta: 7, aat: 8, aatta: 8, noy: 9, noyta: 9,
  dosh: 10, doshta: 10, egaro: 11, baro: 12, ponero: 15, kudi: 20, bish: 20,
  // Hinglish
  do: 2, teen: 3, paanch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9,
  das: 10, gyarah: 11, barah: 12, pandrah: 15, bees: 20,
  // Bengali digits / words
  "১": 1, "২": 2, "৩": 3, "৪": 4, "৫": 5, "৬": 6, "৭": 7, "৮": 8, "৯": 9, "১০": 10,
  "এক": 1, "একটা": 1, "একটি": 1, "একটো": 1, "দুই": 2, "দুটো": 2, "দুটি": 2, "তিন": 3, "তিনটে": 3, "তিনটি": 3,
  "চার": 4, "চারটে": 4, "চারটি": 4, "চারটা": 4, "পাঁচ": 5, "পাঁচটা": 5, "পাঁচটি": 5, "ছয়": 6, "ছয়": 6, "ছটা": 6, "সাত": 7, "আট": 8, "নয়": 9, "দশ": 10,
  // Devanagari digits / words
  "१": 1, "२": 2, "३": 3, "४": 4, "५": 5, "६": 6, "७": 7, "८": 8, "९": 9, "१०": 10,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10
};

// Cross-language synonyms mapping common Bengali/Hindi/Banglish/Hinglish/typo words to English keywords
const PRODUCT_SYNONYMS = {
  milk: ["milk", "dudh", "doodh", "amul taaza", "taaza", "দুধ", "দূধ", "মিল্ক", "दूध"],
  bread: ["bread", "bred", "loaf", "harvest", "পাউরুটি", "রুটি", "ব্রেড", "ब्रेड", "रोटी"],
  egg: ["egg", "eggs", "dim", "anda", "ande", "ডিম", "अंडा", "अंडे"],
  butter: ["butter", "buter", "makhan", "makhhan", "মাখন", "বাটার", "मक्खन"],
  avocado: ["avocado", "avokado", "অ্যাভোকাডো", "एवोकाडो"],
  apple: ["apple", "apples", "apel", "seb", "shimla", "আপেল", "सेब"],
  lays: ["lays", "lay's", "chips", "chip", "masala", "চিপস", "লেজ", "चिप्स", "लेज"],
  doritos: ["doritos", "nacho", "nachos", "ডোরিটোস", "নাচোস", "नाचोस"],
  oil: ["oil", "tel", "fortune", "refined", "তেল", "অয়েল", "অয়েল", "तेल"],
  atta: ["atta", "ata", "flour", "aashirvaad", "ashirvad", "chakki", "আটা", "ময়দা", "ময়দা", "आटा"],
  biscuit: ["biscuit", "biscuits", "biscut", "biskut", "hide", "seek", "cookie", "cookies", "বিস্কুট", "बिस्कुट", "बिस्किट"],
  cake: ["cake", "plum", "কেক", "केक"],
  ferrero: ["ferrero", "chocolate", "choco", "gift", "festive", "চকোলেট", "চকলেট", "चॉकलेट"],
  coffee: ["coffee", "cofee", "nescafe", "কফি", "कॉफी"],
  almond: ["almond", "almonds", "badam", "বাদাম", "बादाम"],
  earbud: ["earbud", "earbuds", "boat", "headphone", "headphones", "ইয়ারবাড", "ईयरबड्स"],
  powerbank: ["power bank", "powerbank", "charger", "usb", "পাওয়ার ব্যাংক", "पावर बैंक"],
  paneer: ["paneer", "panner", "paner", "ponir", "পনির", "पनीर"],
  banana: ["banana", "kela", "kola", "কলা", "केला"],
  spinach: ["spinach", "palak", "saag", "পালং", "पालक"],
  maggi: ["maggi", "magi", "noodle", "noodles", "ম্যাগি", "मैगी"]
};

function normalizeDigits(text = "") {
  const bn = "০১২৩৪৫৬৭৮৯";
  const hi = "०१२३४५६७८९";
  let out = String(text || "");
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(bn[i], String(i)).replaceAll(hi[i], String(i));
  }
  return out;
}

function parseQtyToken(tok = "") {
  const clean = normalizeDigits(tok).toLowerCase().trim();
  const numMatch = clean.match(/^(\d+)(?:ta|ti|to|te|pc|pcs|pkt|packet|kg|g|l|ml|piece|pieces|nos|x|টি|টা|টো|টে|পিস|প্যাকেট|বোতল|কেজি|লিটার|पीस|पैकेट)?$/);
  if (numMatch) {
    const v = Number(numMatch[1]);
    if (v >= 1 && v <= 500) return v;
  }
  if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, clean)) return NUMBER_WORDS[clean];
  return null;
}

function scoreProductMatch(phrase, prod) {
  const p = String(phrase || "").toLowerCase().trim();
  if (!p || p.length < 2) return 0;
  const name = (prod.name || "").toLowerCase();
  const sku = (prod.sku || "").toLowerCase();
  if (sku && p.includes(sku)) return 100;
  if (name === p) return 95;
  if (name.includes(p) && p.length >= 3) return 80 + Math.min(15, p.length);

  let score = 0;
  const pWords = p.split(/\s+/).filter((w) => w.length >= 2);
  const nameWords = name.split(/\s+/);

  for (const w of pWords) {
    if (nameWords.some((nw) => nw === w)) score += 35;
    else if (nameWords.some((nw) => nw.includes(w) || (w.length >= 4 && w.includes(nw)))) score += 20;
  }

  // Cross-language synonym match
  for (const [canon, aliases] of Object.entries(PRODUCT_SYNONYMS)) {
    const phraseHasAlias = aliases.some((a) => p.includes(a));
    const prodHasCanonOrAlias =
      name.includes(canon) || aliases.some((a) => name.includes(a));
    if (phraseHasAlias && prodHasCanonOrAlias) {
      score += 55;
    }
  }
  return score;
}

export function findBestProductMatch(phrase, products = []) {
  let best = null;
  let bestScore = 0;
  for (const prod of products) {
    const sc = scoreProductMatch(phrase, prod);
    if (sc > bestScore) {
      bestScore = sc;
      best = prod;
    }
  }
  return bestScore >= 30 ? best : null;
}

/**
 * Extracts one or more { product, qty } pairs from natural speech like:
 *   "2 milk and 1 bread"
 *   "2ta doodh ar 3ta dim"
 *   "পাঁচটা ডিম আর ২টো দুধ"
 */
export function extractCartItemsFromSpeech(rawText = "", products = []) {
  const norm = normalizeDigits(rawText);
  // Strip common command prefixes / suffixes before splitting items
  const cleaned = norm
    .replace(/\b(make|create|generate|prepare|new|save|please|plz|add|put|give|bill|invoice|cart|order|for|customer|named|name|in|by|via|with|discount|percent|pct|rs|rupees|taka|upi|cash|to|my|the|aaj|ajke|ekta|banao|banau|kore|koro|dao|dau|daal|dal|de|do|mein|me|e|te|bad|remove|delete|hatao|take|off|from|items?|product|products|qty|pcs|piece|pieces|packet|packets|pkt|pack|bottle|box|kg|gram|g)\b/gi, " ")
    .replace(/(বিল|বানাও|তৈরি|করো|করে|দাও|কার্টে|যোগ|বিলে|দিন|बिल|बनाओ|बनाइए|कार्ट|में|डालो|जोड़ो|दें|को|के|लिए|নামে|নাম|কাস্টমার|ক্যাশ|ডিসকাউন্ট|ছাড়|रुपये|টাকা)/g, " ");

  const segments = cleaned
    .split(/(?:,|&|\+|\band\b|\bar\b|\baar\b|\baur\b|\bplus\b|এবং|আর|और)/i)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 2);

  const found = [];
  const usedIds = new Set();

  for (const seg of segments) {
    const tokens = seg.split(/\s+/).filter(Boolean);
    let qty = 1;
    const nonQtyTokens = [];

    for (let i = 0; i < tokens.length; i++) {
      const qVal = parseQtyToken(tokens[i]);
      if (qVal !== null && qty === 1 && tokens.length > 1) {
        qty = qVal;
      } else {
        nonQtyTokens.push(tokens[i]);
      }
    }

    const candPhrase = nonQtyTokens.join(" ").trim();
    if (!candPhrase) continue;

    // Exact segment match first
    const prod = findBestProductMatch(candPhrase, products);
    if (prod && !usedIds.has(prod.id)) {
      usedIds.add(prod.id);
      found.push({ product: prod, qty });
    }
  }

  // Fallback: single-product phrase scan across entire sentence if segment split missed it
  if (found.length === 0) {
    for (const [canon, aliases] of Object.entries(PRODUCT_SYNONYMS)) {
      const hitAlias = aliases.find((a) => norm.toLowerCase().includes(a));
      if (!hitAlias) continue;
      const prod = products.find(
        (p) =>
          p.name.toLowerCase().includes(canon) ||
          aliases.some((a) => p.name.toLowerCase().includes(a))
      );
      if (prod && !usedIds.has(prod.id)) {
        // Look for a digit/word immediately before or after alias
        const rx = new RegExp(`(\\d+|${Object.keys(NUMBER_WORDS).filter((k) => k.length > 1).join("|")})\\s*(?:ta|ti|pc|pcs|pkt|x)?\\s*${hitAlias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
        const m = norm.match(rx);
        const qty = m ? (parseQtyToken(m[1]) || 1) : 1;
        usedIds.add(prod.id);
        found.push({ product: prod, qty });
      }
    }
  }

  return found;
}

/**
 * Extracts customer name, phone, payment mode, and discount from any bill/cart command.
 */
function extractBillMeta(rawText = "") {
  const norm = normalizeDigits(rawText);
  const low = norm.toLowerCase();

  // Payment mode: UPI or Cash ONLY
  let paymentMode = null;
  if (/\b(cash|nagad|nogod|nakad)\b|ক্যাশ|ক্যাশে|নগদ|कैश|नकद/.test(low)) {
    paymentMode = "Cash";
  } else if (/\b(upi|gpay|google pay|phonepe|paytm|qr|online pay)\b|ইউপিআই|यूपीआई/.test(low)) {
    paymentMode = "UPI";
  }

  // Discount (% or flat ₹)
  let discount = null;
  const pctMatch =
    norm.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|pct|পার্সেন্ট|प्रतिशत)\s*(?:off|discount|char|ছাড়|छूट)?/i) ||
    norm.match(/(?:discount|off|char|ছাড়|ডিসকাউন্ট|छूट)\s*(?:of|is)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent|pct|পার্সেন্ট|प्रतिशत)/i);
  if (pctMatch) {
    discount = { mode: "pct", value: Math.min(99, Math.max(0, Number(pctMatch[1]))) };
  } else {
    const flatMatch =
      norm.match(/(?:flat|rs\.?|₹)\s*(\d+(?:\.\d+)?)\s*(?:off|discount|char|ছাড়|छूट)/i) ||
      norm.match(/(\d+(?:\.\d+)?)\s*(?:rs|rupees?|taka|tk|₹|টাকা|रुपये)\s*(?:off|discount|char|ছাড়|ডিসকাউন্ট|छूट)/i) ||
      norm.match(/(?:discount|char|ছাড়|ডিসকাউন্ট|छूट)\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)\s*(?:rs|rupees?|taka|tk|₹|টাকা|रुपये)/i);
    if (flatMatch) {
      discount = { mode: "flat", value: Math.max(0, Number(flatMatch[1])) };
    } else if (/\b(remove|clear|no|zero|hatao|bad)\s*discount\b|discount\s*(remove|clear|hatao|zero|0)/i.test(low)) {
      discount = { mode: "pct", value: 0 };
    }
  }

  // Phone number (10-digit Indian mobile)
  const phoneMatch = norm.match(/\b([6-9]\d{9})\b/);
  const customerPhone = phoneMatch ? phoneMatch[1] : null;

  // Customer name
  let customerName = null;
  const namePatterns = [
    /(?:customer\s*(?:name)?|naam|name)\s*(?:is|:|=)?\s+([A-Za-z\u0980-\u09FF\u0900-\u097F][A-Za-z\u0980-\u09FF\u0900-\u097F\s]{1,22}?)(?=\s+(?:in|by|via|with|cash|upi|phone|number|discount|off|char|bill|save|print|and|ar|aur|mein|e|te|₹|\d)|$)/i,
    /(?:for|jonno|er jonno|ke liye)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?=\s+(?:in|by|via|with|cash|upi|phone|discount|off|bill|save|print|\d)|$)/
  ];
  for (const rx of namePatterns) {
    const m = norm.match(rx);
    if (m && m[1]) {
      const cand = m[1].trim();
      const lowerCand = cand.toLowerCase();
      if (!["milk", "bread", "egg", "eggs", "oil", "atta", "cake", "bill", "me", "cash", "upi", "today", "sale", "sales", "discount", "store"].includes(lowerCand)) {
        customerName = cand;
        break;
      }
    }
  }

  return { paymentMode, discount, customerPhone, customerName };
}

/**
 * Formats localized reply message matching the user's detected language family.
 */
function msgByLang(family, en, bn, hi) {
  if (family === "bn") return bn;
  if (family === "hi") return hi;
  return en;
}

/**
 * Parses a natural spoken or typed command into an executable app action (or null if informational query).
 */
export function parseAppCommand(rawText = "", ctx = {}, preferredLang = "auto") {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const norm = normalizeDigits(text);
  const low = norm.toLowerCase();
  const products = Array.isArray(ctx?.products) ? ctx.products : [];
  const bills = Array.isArray(ctx?.bills) ? ctx.bills : [];
  const lang = detectNlpLanguage(text, preferredLang).family;

  // Don't hijack pure informational questions like "milk price?", "today's sales?", "low stock?"
  const isPureQuestion =
    /\b(koto|kitna|kitni|kitne|what is|how much|how many|tell me|report|summary|analytics|gst|cgst|sgst|expir|meyad|low stock|profit|margin|loss)\b|কত|কবে|কোন|कितना|कितनी|क्या है/i.test(low) &&
    !/\b(add|make|create|generate|save|open|show|go to|switch|set|update|change|remove|delete|clear|print|scan|night|dark|light|day|auto|theme)\b|বানাও|করো|খোলো|দাও|দেখাও|बनाओ|खोलो|डालो|हटाओ|दिखाओ|प्रिंट/i.test(low);
  if (isPureQuestion) return null;

  // 1. CLOSE AI
  if (/^(close|exit|quit|bandho|bondho|bandh)\b|বন্ধ করো|बंद करो/i.test(low)) {
    return {
      type: "CLOSE_AI",
      replyText: msgByLang(lang, "Closing Poumon AI. Let me know anytime!", "পৌমন এআই বন্ধ করছি। দরকার হলে আবার ডাকবেন!", "पौमन एआई बंद कर रही हूँ। ज़रूरत हो तो फिर बुलाइएगा!")
    };
  }

  // 2. THEME (Day / Night / Auto)
  if (/\b(dark mode|night mode|dark theme|night theme)\b|রাত মোড|ডার্ক মোড|ড্রাক মোড|नाइट मोड|डार्क मोड/i.test(low)) {
    return {
      type: "SET_THEME",
      mode: "night",
      title: "Night Mode Enabled",
      replyText: msgByLang(lang, "Switched app to Night Mode.", "অ্যাপটি নাইট মোডে চালু করা হলো।", "ऐप को नाइट मोड में बदल दिया गया है।")
    };
  }
  if (/\b(light mode|day mode|light theme|day theme)\b|দিন মোড|লাইট মোড|डे मोड|लाइट मोड/i.test(low)) {
    return {
      type: "SET_THEME",
      mode: "day",
      title: "Day Mode Enabled",
      replyText: msgByLang(lang, "Switched app to Day Mode.", "অ্যাপটি ডে মোডে চালু করা হলো।", "ऐप को डे मोड में बदल दिया गया है।")
    };
  }
  if (/\b(auto mode|auto theme|system theme)\b|অটো মোড|অটো থিম/i.test(low)) {
    return {
      type: "SET_THEME",
      mode: "auto",
      title: "Auto Theme Enabled",
      replyText: msgByLang(lang, "Switched appearance to System Auto.", "থিম অটো মোডে সেট করা হলো।", "थीम को सिस्टम ऑटो पर सेट कर दिया गया है।")
    };
  }

  // 3. SETTINGS TOGGLES
  if (/\bround\s*off\b/i.test(low)) {
    const val = /\b(off|disable|bandho|0)\b/i.test(low) ? false : /\b(on|enable|chalu|1)\b/i.test(low) ? true : null;
    return {
      type: "TOGGLE_SETTING",
      key: "roundOffTotal",
      value: val,
      title: "Round Off Setting",
      replyText: msgByLang(lang, "Updated Round Off Grand Total setting.", "রাউন্ড অফ সেটিং আপডেট করা হলো।", "राउंड ऑफ सेटिंग अपडेट कर दी गई है।")
    };
  }
  if (/\bauto\s*print\b/i.test(low)) {
    const val = /\b(off|disable|bandho|0)\b/i.test(low) ? false : /\b(on|enable|chalu|1)\b/i.test(low) ? true : null;
    return {
      type: "TOGGLE_SETTING",
      key: "autoPrintOnSave",
      value: val,
      title: "Auto-Print Setting",
      replyText: msgByLang(lang, "Updated Auto-Print on Save setting.", "অটো-প্রিন্ট সেটিং আপডেট করা হলো।", "ऑटो-प्रिंट सेटिंग अपडेट कर दी गई है।")
    };
  }

  // 4. OPEN MODALS (Add Product, Scanner, Offer Builder)
  if (/\b(add new (item|product)|new (item|product)|notun (item|product)|naya (item|product))\b|নতুন (প্রোডাক্ট|আইটেম)|नया (आइटम|प्रोडक्ट)/i.test(low) && !extractCartItemsFromSpeech(text, products).length) {
    return {
      type: "OPEN_MODAL",
      modal: "addItem",
      title: "Add New Product",
      replyText: msgByLang(lang, "Opening Add New Mall Item form.", "নতুন প্রোডাক্ট যোগ করার ফর্ম খুলছি।", "नया आइटम जोड़ने का फ़ॉर्म खोल रही हूँ।")
    };
  }
  if (/\b(open scanner|scan barcode|barcode scan|scan item|scanner kholo)\b|স্ক্যানার|স্ক্যান করো|स्कैन|स्कैनर/i.test(low)) {
    return {
      type: "OPEN_MODAL",
      modal: "scanner",
      title: "Barcode Scanner",
      replyText: msgByLang(lang, "Opening Barcode Scanner.", "বারকোড স্ক্যানার খুলছি।", "बारकोड स्कैनर खोल रही हूँ।")
    };
  }
  if (/\b(set offer|add offer|new offer|create offer|offer builder)\b|নতুন অফার|অফার সেট|ऑफर बनाओ/i.test(low)) {
    return {
      type: "OPEN_MODAL",
      modal: "offer",
      title: "Offer Builder",
      replyText: msgByLang(lang, "Opening Store Offer Builder.", "স্টোর অফার বিল্ডার খুলছি।", "स्टोर ऑफ़र बिल्डर खोल रही हूँ।")
    };
  }

  // 5. UPDATE PRODUCT PRICE OR ADD STOCK
  const priceMatch = norm.match(/(?:set|update|change)?\s*([a-z\u0980-\u09FF\u0900-\u097F\s]{2,20}?)\s*(?:price|rate|dam|daam|keemat|দাম|রেট|कीमत)\s*(?:to|is|=|koro|karo|করো|करो)?\s*(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)/i);
  if (priceMatch && !/\b(discount|offer)\b/i.test(low)) {
    const prod = findBestProductMatch(priceMatch[1], products);
    const newPrice = Number(priceMatch[2]);
    if (prod && newPrice > 0) {
      return {
        type: "UPDATE_PRICE",
        productId: prod.id,
        productName: prod.name,
        price: newPrice,
        title: `Price Updated: ${prod.name}`,
        replyText: msgByLang(
          lang,
          `Updated ${prod.name} selling price to ₹${newPrice}.`,
          `${prod.name}-এর দাম আপডেট করে ₹${newPrice} করা হলো।`,
          `${prod.name} की कीमत ₹${newPrice} कर दी गई है।`
        )
      };
    }
  }
  const addStockMatch = norm.match(/(?:add|restock|plus)\s+(\d+)\s*(?:pcs|pieces?|stock|qty|units?)?\s*(?:stock|to|in|for)?\s+([a-z\u0980-\u09FF\u0900-\u097F\s]{2,22})/i);
  if (addStockMatch && /\b(stock|restock|inventory)\b|স্টক|स्टॉक/i.test(low)) {
    const qty = Math.max(1, Number(addStockMatch[1]));
    const prod = findBestProductMatch(addStockMatch[2], products);
    if (prod) {
      return {
        type: "ADD_STOCK",
        productId: prod.id,
        productName: prod.name,
        qty,
        title: `Stock Added: +${qty} ${prod.name}`,
        replyText: msgByLang(
          lang,
          `Added ${qty} pcs to ${prod.name} stock (new batch).`,
          `${prod.name}-এর স্টকে ${qty} পিস নতুন ব্যাচ যোগ করা হলো।`,
          `${prod.name} के स्टॉक में ${qty} पीस जोड़ दिए गए हैं।`
        )
      };
    }
  }

  // 6. CLEAR CART
  if (/\b(clear|empty|reset|khali|saaf)\s*(the\s*)?(cart|bag|current bill)\b|(cart|bag)\s*(clear|empty|khali|saaf|reset)/i.test(low) || /কার্ট খালি|কার্ট ক্লিয়ার|কার্ট মুছে|कार्ट खाली|कार्ट साफ/.test(low)) {
    return {
      type: "CLEAR_CART",
      title: "Cart Cleared",
      replyText: msgByLang(lang, "Active billing cart has been cleared.", "কার্ট সম্পূর্ণ খালি করা হলো।", "बिलिंग कार्ट खाली कर दिया गया है।")
    };
  }

  // 7. REMOVE ITEM FROM CART
  if (/\b(remove|delete|hatao|bad dao|take out|nikalo)\b|বাদ দাও|মুছে|हटाओ|निकालो/i.test(low) && !/\bbill\s*(pm-|0\d{3})/i.test(low)) {
    const items = extractCartItemsFromSpeech(text, products);
    if (items.length > 0) {
      return {
        type: "REMOVE_FROM_CART",
        items: items.map((x) => ({ id: x.product.id, name: x.product.name, qty: x.qty })),
        title: "Removed from Cart",
        replyText: msgByLang(
          lang,
          `Removed ${items.map((x) => x.product.name).join(", ")} from cart.`,
          `কার্ট থেকে ${items.map((x) => x.product.name).join(", ")} বাদ দেওয়া হলো।`,
          `कार्ट से ${items.map((x) => x.product.name).join(", ")} हटा दिया गया है।`
        )
      };
    }
  }

  // 8. OPEN SPECIFIC BILL
  const billNoMatch = norm.match(/\b(PM-\d{4}-\d{4}|0\d{3})\b/i);
  if (billNoMatch && /\b(open|show|view|print|edit|dekhao|kholo|khol|dekho)\b|খোলো|দেখাও|প্রিন্ট|खोलो|दिखाओ|प्रिंट/i.test(low)) {
    const key = billNoMatch[1].toLowerCase();
    const target = bills.find((b) => b.billNo.toLowerCase() === key || b.billNo.toLowerCase().endsWith(key));
    if (target) {
      if (/\bprint\b|প্রিন্ট|प्रिंट/i.test(low)) {
        return {
          type: "PRINT_BILL",
          billNo: target.billNo,
          title: `Print ${target.billNo}`,
          replyText: msgByLang(lang, `Opening ${target.billNo} for thermal printing.`, `${target.billNo} থার্মাল প্রিন্টের জন্য খুলছি।`, `${target.billNo} थर्मल प्रिंट के लिए खोल रही हूँ।`)
        };
      }
      return {
        type: "OPEN_BILL",
        billNo: target.billNo,
        title: `Opened ${target.billNo}`,
        replyText: msgByLang(lang, `Opened invoice ${target.billNo} (${target.customer}, ₹${target.grandTotal}).`, `${target.billNo} বিলটি খোলা হলো (${target.customer}, ₹${target.grandTotal})।`, `${target.billNo} बिल खोल दिया गया है (${target.customer}, ₹${target.grandTotal})।`)
      };
    }
  }

  // 9. PRINT CURRENT RECEIPT (respects thermal printer only!)
  if (/\b(print receipt|print bill|print invoice|thermal print|bill print|receipt print)\b|বিল প্রিন্ট|প্রিন্ট করো|रसीद प्रिंट|बिल प्रिंट/i.test(low)) {
    return {
      type: "PRINT_CURRENT",
      title: "Thermal Print",
      replyText: msgByLang(lang, "Checking connected thermal printer...", "থার্মাল প্রিন্টার কানেকশন চেক করছি...", "थर्मल प्रिंटर कनेक्शन चेक कर रही हूँ...")
    };
  }

  // 10. CREATE / SAVE / GENERATE BILL (supports full multi-item sentence!)
  const wantsMakeOrSaveBill =
    /\b(make|create|generate|prepare|save|finalize|complete|checkout|build)\s+(a\s+|new\s+|the\s+|this\s+)?(bill|invoice|receipt)\b/i.test(low) ||
    /\b(bill|invoice)\s+(banao|banau|bani|bana|kore dao|koro|korun|save koro|generate koro|complete koro|ready koro)\b/i.test(low) ||
    /\b(save|generate)\s+bill\b/i.test(low) ||
    /(বিল\s*(বানাও|তৈরি|করো|করে দাও|সেভ|বানিয়ে দাও)|बिल\s*(बनाओ|बनाइए|सेव|तैयार))/i.test(low);

  if (wantsMakeOrSaveBill) {
    const items = extractCartItemsFromSpeech(text, products);
    const meta = extractBillMeta(text);
    const hasExistingCart = (ctx?.cartSummary?.itemCount || 0) > 0;

    if (items.length === 0 && !hasExistingCart) {
      return {
        type: "ASK_ITEMS_FOR_BILL",
        title: "Which items?",
        replyText: msgByLang(
          lang,
          "Sure! Tell me the items and quantities — for example, 'Make a bill for 2 milk and 1 bread in cash'.",
          "নিশ্চয়ই! কোন কোন আইটেম ও কতগুলো হবে বলুন — যেমন '২টো দুধ আর ১টা ব্রেডের বিল বানাও'।" ,
          "ज़रूर! कौन से आइटम और कितनी मात्रा चाहिए बताइए — जैसे '2 दूध और 1 ब्रेड का बिल बनाओ'।"
        )
      };
    }

    const itemsDesc = items.map((x) => `${x.qty}× ${x.product.name}`).join(", ");
    return {
      type: "CREATE_AND_SAVE_BILL",
      items: items.map((x) => ({ id: x.product.id, name: x.product.name, qty: x.qty })),
      paymentMode: meta.paymentMode,
      discount: meta.discount,
      customerName: meta.customerName,
      customerPhone: meta.customerPhone,
      title: items.length > 0 ? "Creating Bill" : "Saving Current Bill",
      replyText:
        items.length > 0
          ? msgByLang(
              lang,
              `Creating bill for ${itemsDesc}${meta.customerName ? ` (${meta.customerName})` : ""}${meta.paymentMode ? ` via ${meta.paymentMode}` : ""}...`,
              `${itemsDesc}${meta.customerName ? ` (${meta.customerName})` : ""}-এর বিল তৈরি করছি...`,
              `${itemsDesc}${meta.customerName ? ` (${meta.customerName})` : ""} का बिल बना रही हूँ...`
            )
          : msgByLang(
              lang,
              "Saving your active cart as a GST bill...",
              "আপনার বর্তমান কার্টটি GST বিল হিসেবে সেভ করছি...",
              "आपका मौजूदा कार्ट GST बिल के रूप में सेव कर रही हूँ..."
            )
    };
  }

  // 11. ADD ITEMS TO CART (even without saying "make bill")
  const wantsAddCart =
    /\b(add|put|include|plus|cart e|bill e|bill mein|cart mein|daal|dal)\b|যোগ করো|দাও|দিন|ডাল|जोड़ो|डालो|कार्ट में|बिल में/i.test(low);
  if (wantsAddCart) {
    const items = extractCartItemsFromSpeech(text, products);
    const meta = extractBillMeta(text);
    if (items.length > 0) {
      const desc = items.map((x) => `${x.qty}× ${x.product.name}`).join(", ");
      return {
        type: "ADD_TO_CART",
        items: items.map((x) => ({ id: x.product.id, name: x.product.name, qty: x.qty })),
        paymentMode: meta.paymentMode,
        discount: meta.discount,
        customerName: meta.customerName,
        customerPhone: meta.customerPhone,
        title: "Added to Cart",
        replyText: msgByLang(
          lang,
          `Added ${desc} to cart.`,
          `কার্টে ${desc} যোগ করা হলো।`,
          `कार्ट में ${desc} जोड़ दिया गया है।`
        )
      };
    }
  }

  // 12. SET PAYMENT MODE / DISCOUNT / CUSTOMER NAME STANDALONE
  const metaOnly = extractBillMeta(text);
  if (
    /\b(set|change|apply|give|make|pay|payment|discount|customer|naam|name)\b|পেমেন্ট|ডিসকাউন্ট|ছাড়|কাস্টমার|नाम|छूट|पेमेंट/i.test(low) &&
    (metaOnly.paymentMode || metaOnly.discount || metaOnly.customerName || metaOnly.customerPhone)
  ) {
    const parts = [];
    if (metaOnly.customerName) parts.push(`customer ${metaOnly.customerName}`);
    if (metaOnly.customerPhone) parts.push(`phone ${metaOnly.customerPhone}`);
    if (metaOnly.paymentMode) parts.push(`mode ${metaOnly.paymentMode}`);
    if (metaOnly.discount) {
      parts.push(
        metaOnly.discount.value === 0
          ? "discount cleared"
          : metaOnly.discount.mode === "flat"
            ? `₹${metaOnly.discount.value} discount`
            : `${metaOnly.discount.value}% discount`
      );
    }
    return {
      type: "SET_BILL_META",
      ...metaOnly,
      title: "Bill Updated",
      replyText: msgByLang(
        lang,
        `Updated bill: ${parts.join(", ")}.`,
        `বিল আপডেট করা হলো: ${parts.join(", ")}।`,
        `बिल अपडेट किया गया: ${parts.join(", ")}।`
      )
    };
  }

  // 13. NAVIGATION COMMANDS
  if (/\b(open|go to|show|take me to|kholo|dekhao|jao)\b|খোলো|দেখাও|যাও|खोलो|दिखाओ|जाओ/i.test(low) || /^(home|bills|reports|profile|settings|categories|inventory|cart)$/i.test(low)) {
    if (/\b(home|dashboard|main)\b|হোম|होम/i.test(low)) {
      return { type: "NAVIGATE", target: "home", title: "Home", replyText: msgByLang(lang, "Opening Home billing desk.", "হোম পেজ খুলছি।", "होम पेज खोल रही हूँ।") };
    }
    if (/\b(categories|category|inventory|stock|items|products|catalog)\b|ক্যাটাগরি|স্টক|আইটেম|स्टॉक|आइटम/i.test(low)) {
      return { type: "NAVIGATE", target: "categories", title: "Inventory & Items", replyText: msgByLang(lang, "Opening Store Inventory.", "স্টোর ইনভেন্টরি খুলছি।", "स्टोर इन्वेंटरी खोल रही हूँ।") };
    }
    if (/\b(cart|receipt|checkout|bill page|print page)\b|কার্ট|রসিদ|कार्ट|रसीद/i.test(low)) {
      return { type: "NAVIGATE", target: "print", title: "Bill & Receipt", replyText: msgByLang(lang, "Opening Bill & Tax Invoice page.", "বিল ও রসিদ পেজ খুলছি।", "बिल और रसीद पेज खोल रही हूँ।") };
    }
    if (/\b(bills|all bills|invoices|history|ledger|orders)\b|সব বিল|বিল লিস্ট|सभी बिल|बिल/i.test(low)) {
      return { type: "NAVIGATE", target: "bills", title: "All Bills Hub", replyText: msgByLang(lang, "Opening All Bills Hub.", "অল বিলস পেজ খুলছি।", "ऑल बिल्स हब खोल रही हूँ।") };
    }
    if (/\b(reports|report|analytics|gst report|summary|chart|graph)\b|রিপোর্ট|অ্যানালিটিক্স|रिपोर्ट/i.test(low)) {
      return { type: "NAVIGATE", target: "reports", title: "Reports & Analytics", replyText: msgByLang(lang, "Opening Reports & GST Analytics.", "রিপোর্টস ও GST অ্যানালিটিক্স খুলছি।", "रिपोर्ट्स और GST एनालिटिक्स खोल रही हूँ।") };
    }
    if (/\b(profile|settings|setting|account|backup)\b|প্রোফাইল|সেটিংস|ব্যাকআপ|प्रोफ़ाइल|सेटिंग्स/i.test(low)) {
      return { type: "NAVIGATE", target: "profile", title: "Profile & Settings", replyText: msgByLang(lang, "Opening Profile & Settings.", "প্রোফাইল ও সেটিংস খুলছি।", "प्रोफ़ाइल और सेटिंग्स खोल रही हूँ।") };
    }
  }

  return null;
}

/**
 * Extracts optional trailing `<<<ACTION:{...}>>>` emitted by LLM when handling complex requests.
 */
export function extractLlmActionBlock(rawText = "") {
  const txt = String(rawText || "");
  const m = txt.match(/<<<ACTION:\s*(\{[\s\S]*?\})\s*>>>/);
  if (!m) return { cleanText: txt.trim(), action: null };
  let action = null;
  try {
    action = JSON.parse(m[1]);
  } catch {
    action = null;
  }
  return { cleanText: txt.replace(m[0], "").trim(), action };
}
