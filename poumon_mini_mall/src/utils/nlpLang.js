// Poumon AI — Trilingual & Code-Mixed NLP Language Detector & Prompt Builder
// Accurately distinguishes 5 modes:
//   "en"       — Pure English ("What are today's sales?")
//   "bn"       — Bengali Unicode script ("আজকের সেল কত?")
//   "bn-mixed" — Banglish / Bengali + English words ("ajker sales koto ache?")
//   "hi"       — Hindi Devanagari script ("आज की सेल कितनी है?")
//   "hi-mixed" — Hinglish / Hindi + English words ("aaj ki sales kitni hai?")

const BN_ROMAN_STRONG = new Set([
  "koto", "ache", "achhe", "ase", "nai", "nei", "ajker", "ajke", "kalker",
  "kalke", "amar", "amr", "amader", "tomar", "apnar", "apni", "tumi", "ami",
  "taka", "tk", "daam", "dam", "lav", "laav", "khoti", "meyad", "baki", "hisab",
  "hishab", "kobe", "kothay", "kivabe", "kibhabe", "keno", "kon", "konta",
  "gulo", "gulor", "korbo", "korbi", "koren", "korun", "kora",
  "koro", "hobe", "hoy", "hoye", "hoyeche", "chilo", "chilam", "dekhau", "dekhao",
  "dekhte", "bol", "bolo", "bolun", "dao", "dau", "dite", "nibo", "nile",
  "lagbe", "dorkar", "sesh", "shesh", "kom", "beshi", "bhalo", "valo", "kharap",
  "sundor", "onek", "ektu", "ekhon", "ebar", "sob", "shob", "puro", "kono",
  "jeta", "jekono", "kintu", "jodi", "tobe", "tahole",
  "thake", "thakbe", "dhukche", "bikri", "khoroch", "mal", "maal", "dokan",
  "chai", "jao", "ese", "asbe", "ashe", "namaskar", "nomoshkar", "dhonnobad",
  "kemon", "bujhlam", "bujhecho", "parbo", "pari", "hoyegeche", "ekane", "okane",
  "shei", "eta", "ota", "seta", "erokom", "orokom", "mane",
  "jante", "janao", "shono", "shunbo", "kore", "diye", "niye", "theke", "sathe",
  "motamoti", "karon", "proshno", "uttor", "chiro", "barabo", "komabo"
]);

const HI_ROMAN_STRONG = new Set([
  "kya", "hai", "hain", "nahi", "nhi", "kitna", "kitni", "kitne", "kaise", "kaisa",
  "kaisi", "kahan", "kaha", "kab", "kyun", "kyu", "kaun", "mera", "meri", "mere",
  "tera", "teri", "aap", "aapka", "aapki", "aapke", "tum", "tumhara", "hamara",
  "mujhe", "mujhko", "hume", "humko", "batao", "bataiye", "batana", "dikhao",
  "dikhaiye", "karna", "karni", "karo", "kariye", "karenge", "hoga", "hogi", "honge",
  "hua", "hui", "hue", "tha", "thi", "abhi", "aaj", "kal", "parso", "sab",
  "saara", "saari", "bahut", "zyada", "jyada", "kam", "thoda", "thodi", "accha",
  "achha", "acha", "bura", "theek", "thik", "chahiye", "chaahiye", "milega",
  "bacha", "bache", "baki", "bechna", "bikri", "munafa", "nuksan", "kharch", "kharcha",
  "paisa", "paise", "rupay", "rupaye", "daam", "keemat", "maal", "dukaan", "dukan",
  "nahin", "wala", "wali", "wale", "mein",
  "aur", "lekin", "magar", "agar", "toh", "phir", "fir", "bhai",
  "ji", "namaste", "shukriya", "dhanyawad", "samajh", "sakte", "sakta", "sakti",
  "khatam", "khtm", "dikh", "bolo", "boliye", "suno", "dekho", "rakho", "bhejo",
  "yeh", "woh", "iska", "uska", "kiska", "sabse", "koi", "kuch", "sirf", "badhaye"
]);

const SHARED_EN_RETAIL = new Set([
  "sales", "sale", "sell", "stock", "profit", "margin", "gst", "tax", "cgst", "sgst",
  "bill", "bills", "invoice", "receipt", "upi", "cash", "order", "orders", "online",
  "offer", "offers", "discount", "expiry", "expire", "expiring", "expired", "batch",
  "batches", "low", "high", "top", "best", "price", "cost", "mrp", "rate", "item",
  "items", "product", "products", "sku", "category", "categories", "department",
  "report", "reports", "today", "yesterday", "week", "month", "total", "net", "avg",
  "average", "store", "mall", "shop", "help", "show", "give", "tell", "list", "check",
  "what", "which", "how", "when", "where", "who", "why", "much", "many", "is", "are",
  "was", "were", "the", "of", "for", "in", "on", "to", "and", "or", "my", "our", "me",
  "can", "you", "please", "thank", "thanks", "hello", "hi", "hey", "good", "morning",
  "evening", "night", "summary", "blinkit", "swiggy", "zepto", "zomato", "amul", "milk"
]);

/**
 * Detects exact NLP language mode of user text.
 * Returns { mode: "en"|"bn"|"bn-mixed"|"hi"|"hi-mixed", family: "en"|"bn"|"hi", voiceLocale: "en-IN"|"bn-IN"|"hi-IN" }
 */
export function detectNlpLanguage(rawText = "", preferredLang = "auto") {
  const text = String(rawText || "").trim();

  // Explicit user override from Live Mode pills (still preserves script vs mixed when auto)
  if (preferredLang === "bn") {
    return {
      mode: /[\u0980-\u09FF]/.test(text) ? "bn" : "bn-mixed",
      family: "bn",
      voiceLocale: "bn-IN"
    };
  }
  if (preferredLang === "hi") {
    return {
      mode: /[\u0900-\u097F]/.test(text) ? "hi" : "hi-mixed",
      family: "hi",
      voiceLocale: "hi-IN"
    };
  }

  // 1. Native script detection (highest confidence)
  if (/[\u0980-\u09FF]/.test(text)) {
    return { mode: "bn", family: "bn", voiceLocale: "bn-IN" };
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return { mode: "hi", family: "hi", voiceLocale: "hi-IN" };
  }

  // 2. Token-based Banglish vs Hinglish vs Pure English scoring
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 1);

  if (tokens.length === 0) {
    return { mode: "en", family: "en", voiceLocale: "en-IN" };
  }

  let bnScore = 0;
  let hiScore = 0;

  for (const t of tokens) {
    if (BN_ROMAN_STRONG.has(t)) bnScore += 2;
    if (HI_ROMAN_STRONG.has(t)) hiScore += 2;
  }

  // Strong Banglish bigram/pattern boosts (beats ambiguous words like "er", "ki", "me")
  const padded = ` ${tokens.join(" ")} `;
  if (/\b(koto ache|ache ki|koto taka|ajker sales|ajker bill|ki ki|kivabe|hoyeche|dekhao|bolo na|amake|amar store|meyad sesh)\b/.test(padded)) {
    bnScore += 4;
  }
  if (/\b(kitna hai|kitni hai|kitne hain|kya hai|kaise hai|aaj ki|aaj ka|batao na|dikhao na|mera store|bacha hai|nahi hai)\b/.test(padded)) {
    hiScore += 4;
  }
  // Disambiguate "ki": in Banglish "ki ki / ki ache / ki hobe / ki hoy"; in Hinglish "aaj ki / milk ki / bill ki"
  if (/\b(aaj ki|kal ki|sale ki|sales ki|bill ki|store ki|milk ki|gst ki|stock ki|iski|uski)\b/.test(padded)) {
    hiScore += 3;
  }
  if (/\b(ki ki|ki ache|ki holo|ki hobe|ki korbo|ki dorkar|ki offer)\b/.test(padded)) {
    bnScore += 3;
  }
  // Clear Bengali suffix "-er" on English words (e.g., "milk-er", "bill-er", "store-er", "gst-er")
  if (/\b[a-z]{3,}er\b/.test(padded) && /\b(koto|ache|dam|stock|bill|profit|gst)\b/.test(padded)) {
    bnScore += 2;
  }

  // Decide final mode
  if (bnScore >= 2 && bnScore > hiScore) {
    return { mode: "bn-mixed", family: "bn", voiceLocale: "bn-IN" };
  }
  if (hiScore >= 2 && hiScore > bnScore) {
    return { mode: "hi-mixed", family: "hi", voiceLocale: "hi-IN" };
  }
  return { mode: "en", family: "en", voiceLocale: "en-IN" };
}

/**
 * Returns crystal-clear language mirroring rules for the LLM system prompt.
 */
export function buildNlpLanguageInstruction(langInfo, isVoiceMode = false) {
  const { family } = langInfo || { family: "en" };

  if (family === "bn") {
    return (
      `LANGUAGE MODE: BENGALI (বাংলা).\n` +
      `- The user asked in Bengali or Banglish. Always reply cleanly and naturally in **Bengali script (বাংলা)** so both reading and spoken Bengali voice (Tanishaa) sound 100% natural.\n` +
      `- Keep product names/SKUs/bill numbers crisp (e.g. PM-2026-0104, Amul Milk, GST, UPI).\n` +
      (isVoiceMode
        ? `- VOICE MODE: Write 1–2 short, warm, natural spoken Bengali sentences (zero markdown, no bullets, no asterisks).`
        : `- Keep tone polite, warm, and crisp for a retail store owner (short sentences or neat bullets).`)
    );
  }

  if (family === "hi") {
    return (
      `LANGUAGE MODE: HINDI (हिन्दी).\n` +
      `- The user asked in Hindi or Hinglish. Always reply cleanly and naturally in **Hindi Devanagari script (हिन्दी)** so both reading and spoken Hindi voice (Swara) sound 100% natural.\n` +
      `- Keep product names/SKUs/bill numbers crisp (e.g. PM-2026-0104, Amul Milk, GST, UPI).\n` +
      (isVoiceMode
        ? `- VOICE MODE: Write 1–2 short, warm, natural spoken Hindi sentences (zero markdown, no bullets, no asterisks).`
        : `- Keep tone polite, professional, and crisp for a retail store owner (short sentences or neat bullets).`)
    );
  }

  return (
    `LANGUAGE MODE: PROFESSIONAL ENGLISH.\n` +
    `- The user asked in English. Always reply in **clear, polished, professional English** (zero Bengali or Hindi words).\n` +
    (isVoiceMode
      ? `- VOICE MODE: Write 1–2 crisp, warm, natural spoken English sentences (zero markdown, no bullets, no asterisks).`
      : `- Keep tone executive, helpful, and concise (short sentences or neat bullets).`)
  );
}

/**
 * Splits optional dual "display ||| speech" response returned for Banglish/Hinglish voice mode.
 */
export function splitDisplayAndSpeech(raw = "") {
  const txt = String(raw || "").trim();
  const parts = txt.split("|||");
  if (parts.length >= 2) {
    return {
      displayText: parts[0].trim(),
      speechText: parts.slice(1).join(" ").trim()
    };
  }
  return { displayText: txt, speechText: txt };
}
