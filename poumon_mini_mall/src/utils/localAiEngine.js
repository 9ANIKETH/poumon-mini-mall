// Pure offline lightweight greeting & quick-calculator helpers for Shift Desk.

export function normalizeText(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09ff\s₹.%+\-*/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function collapseRepeats(word) {
  return word.replace(/(.)\1{1,}/g, "$1");
}

// Handles elongated greetings/casual chat: "hii", "hiii", "helooo", "hy", "hlw", etc.
export function matchGreetingOrChat(raw) {
  const norm = normalizeText(raw);
  if (!norm) return null;
  const collapsed = norm
    .split(" ")
    .map(collapseRepeats)
    .join(" ");

  if (
    /^(hi|h|hy|hlw|helo|hey|yo|oi|hola|namaste|nomoskar|nomoshkar|salaam|salam|good morning|good afternoon|good evening|kemon|kemon acho|ki khobor|sup|whats up|what's up)\b/.test(
      collapsed
    )
  ) {
    return "greeting";
  }
  if (/^(thank|thanks|thx|tysm|dhonobad|dhanyabad|ok|okay|k|thik ache|acha|nice|god|great|col|super|awesome|bhalo|fine)\b/.test(collapsed)) {
    return "thanks";
  }
  if (/^(bye|goodbye|tata|se you|gn|good night|goodnight|choli)\b/.test(collapsed)) {
    return "bye";
  }
  if (/(who are you|what can you do|your name|help|comand|feature|ki korte par|ki parbe|guide|menu)/.test(collapsed)) {
    return "help";
  }
  return null;
}

// Safe basic arithmetic helper for counter cashiers (e.g. "245*3", "18% of 1000", "500 - 257")
export function tryQuickCalc(raw) {
  const s = String(raw || "").trim().toLowerCase();
  const pctMatch = s.match(/^(\d+(?:\.\d+)?)\s*%\s*(?:of)\s*(\d+(?:\.\d+)?)$/);
  if (pctMatch) {
    const p = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const val = (base * p) / 100;
    return { expr: `${p}% of ₹${base}`, result: val };
  }
  if (/^[\d\s+\-*/().]+$/.test(s) && /[+\-*/]/.test(s) && s.length <= 40) {
    try {
      const val = Function(`"use strict"; return (${s});`)();
      if (typeof val === "number" && Number.isFinite(val)) {
        return { expr: s, result: Math.round(val * 100) / 100 };
      }
    } catch {
      return null;
    }
  }
  return null;
}
