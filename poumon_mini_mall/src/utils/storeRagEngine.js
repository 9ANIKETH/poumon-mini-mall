// Poumon Mini Mall — DeepSeek Store RAG (Retrieval-Augmented Generation) Engine
// Reads VITE_DEEPSEEK_API_KEY from poumon_mini_mall/.env (Vite dev/build env).
// Builds a live searchable knowledge index of the entire store (products, FEFO batches,
// walk-in/stock-in/online bills, GST slabs, offers, categories, settings) and sends only
// the most relevant context chunks to DeepSeek so answers stay accurate & grounded.

import {
  detectNlpLanguage,
  buildNlpLanguageInstruction,
  splitDisplayAndSpeech
} from "./nlpLang";

const SYNONYM_GROUPS = [
  ["sales", "sale", "sell", "sold", "bikri", "income", "revenue", "kamai", "today", "aaj", "ajke", "total"],
  ["profit", "margin", "lav", "laav", "net", "earning", "loss", "khoti", "cost", "cogs"],
  ["gst", "tax", "cgst", "sgst", "slab", "vat", "return", "liability"],
  ["stock", "inventory", "mal", "item", "product", "qty", "quantity", "available", "ache", "koto"],
  ["low", "kom", "reorder", "finish", "sesh", "short", "out", "empty", "alert"],
  ["expiry", "expire", "expiring", "expired", "meyad", "batch", "batches", "soon", "risk", "nosh"],
  ["bill", "bills", "invoice", "receipt", "hisab", "walkin", "customer", "kagaj", "memo"],
  ["upi", "cash", "pay", "payment", "mode", "split", "gpay", "phonepe", "paytm", "taka"],
  ["stockin", "stock-in", "purchase", "supplier", "dealer", "khoroch", "dhukche", "wholesale"],
  ["online", "blinkit", "swiggy", "zepto", "zomato", "delivery", "platform", "order", "orders"],
  ["offer", "offers", "discount", "char", "deal", "promo", "scheme", "sale"],
  ["price", "dam", "rate", "mrp", "cost", "cheap", "expensive", "best"]
];

function resolveBaseUrl(rawBase, apiKey, model) {
  const cleaned = String(rawBase || "").trim().replace(/\/+$/, "");
  if (cleaned) return cleaned;
  const ml = String(model || "").toLowerCase();
  const kl = String(apiKey || "").toLowerCase();
  if (kl.startsWith("sk-proj-") || kl.startsWith("sk-svcacct-")) {
    return "https://api.openai.com/v1";
  }
  if (ml.startsWith("orcarouter/") || kl.startsWith("sk-orca")) {
    return "https://api.orcarouter.ai/v1";
  }
  if (ml.startsWith("openrouter/") || kl.startsWith("sk-or-v1-")) {
    return "https://openrouter.ai/api/v1";
  }
  if (kl.startsWith("gsk_")) {
    return "https://api.groq.com/openai/v1";
  }
  if (kl.startsWith("aq.") || kl.startsWith("aiza")) {
    return "https://generativelanguage.googleapis.com/v1beta";
  }
  return "https://api.deepseek.com";
}

function isNativeGemini(baseUrl, apiKey) {
  const kl = String(apiKey || "").toLowerCase();
  return (
    (baseUrl.includes("generativelanguage.googleapis.com") && !baseUrl.includes("/openai")) ||
    kl.startsWith("aq.")
  );
}

function getEnvConfig() {
  const apiKey = String(import.meta.env.VITE_DEEPSEEK_API_KEY || "").trim();
  let model = String(import.meta.env.VITE_DEEPSEEK_MODEL || "deepseek-chat").trim();
  const baseUrl = resolveBaseUrl(import.meta.env.VITE_DEEPSEEK_BASE_URL, apiKey, model);
  if (baseUrl.includes("api.openai.com") && model.startsWith("openai/")) {
    model = model.replace(/^openai\//, "");
  }
  if (isNativeGemini(baseUrl, apiKey) && (!model || model.toLowerCase() === "gemini")) {
    model = "gemini-3.5-flash-lite";
  }
  return { apiKey, model, baseUrl };
}

function getModelCandidates(primaryModel, baseUrl) {
  const list = [primaryModel];
  if (baseUrl.includes("generativelanguage.googleapis.com") && !baseUrl.includes("/openai")) {
    for (const alt of ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"]) {
      if (!list.includes(alt)) list.push(alt);
    }
  } else if (baseUrl.includes("orcarouter.ai") && primaryModel.endsWith("free")) {
    for (const alt of ["deepseek/deepseek-v4.1-flash-1214-free", "z-ai/glm-5.3-flash-free"]) {
      if (!list.includes(alt)) list.push(alt);
    }
  }
  return list;
}

export function getActiveAiProviderLabel() {
  const { baseUrl, model } = getEnvConfig();
  if (baseUrl.includes("api.openai.com")) return `OpenAI (${model})`;
  if (baseUrl.includes("orcarouter.ai")) return `OrcaRouter (${model})`;
  if (baseUrl.includes("openrouter.ai")) return `OpenRouter (${model})`;
  if (baseUrl.includes("groq.com")) return `Groq (${model})`;
  if (baseUrl.includes("googleapis.com")) return `Gemini (${model})`;
  return `DeepSeek (${model})`;
}

// Lightweight chunk index cache so follow-up queries don't rebuild the index unnecessarily
let _cachedFp = "";
let _cachedChunks = [];

export function isDeepSeekConfigured() {
  const { apiKey } = getEnvConfig();
  return apiKey.length >= 10 && !apiKey.includes("your_deepseek_api_key");
}

function getDaysUntil(dateStr) {
  if (!dateStr || dateStr === "N/A") return 9999;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 9999;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d - now) / (1000 * 60 * 60 * 24));
}

function expandTokens(rawQuery) {
  const base = String(rawQuery || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09ff\s\-./]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const expanded = new Set(base);
  for (const token of base) {
    for (const grp of SYNONYM_GROUPS) {
      if (grp.some((g) => g === token || (token.length >= 3 && g.includes(token)))) {
        grp.forEach((g) => expanded.add(g));
      }
    }
  }
  return { base, expanded: Array.from(expanded) };
}

/**
 * Builds structured, token-efficient RAG knowledge chunks for the entire live store.
 */
export function buildStoreKnowledgeChunks(ctx) {
  const {
    products = [],
    bills = [],
    stockInBills = [],
    onlineBills = [],
    analytics = {},
    cartSummary = {},
    settings = {},
    categories = [],
    offers = []
  } = ctx || {};

  const lowLimit = Number(settings.lowStockLimit) || 20;
  const expDays = Number(settings.expiryAlertDays) || 45;
  const chunks = [];

  // 1. Live Store Summary chunk (always useful)
  const upi = Math.round(analytics.payModes?.UPI || 0);
  const cash = Math.round(analytics.payModes?.Cash || 0);
  const stockInTotal = Math.round(stockInBills.reduce((s, b) => s + (Number(b.grandTotal) || 0), 0));
  const onlineTotal = Math.round(onlineBills.reduce((s, b) => s + (Number(b.grandTotal) || 0), 0));
  const slabText = Object.entries(analytics.gstSlabs || {})
    .map(([slab, val]) => `${slab}% GST: ₹${Number(val || 0).toFixed(2)}`)
    .join(", ");

  chunks.push({
    id: "summary-live",
    kind: "summary",
    priority: 10,
    tags: "store summary sales profit margin gst tax upi cash payment split stockin online cart settings",
    text:
      `[STORE LIVE SUMMARY]\n` +
      `Store: ${settings.storeName || "পৌমন মিনি মল"} | GSTIN: ${settings.gstin || "19AABCP4821M1Z4"}\n` +
      `Today Walk-In Bills: ${analytics.billCount || bills.length} | Total Sales/Income: ₹${Math.round(analytics.totalIncome || 0)}\n` +
      `Total Cost/COGS: ₹${Math.round(analytics.totalCost || 0)} | Net Profit: ₹${Math.round(analytics.netProfit || 0)} | Margin: ${analytics.margin || 0}%\n` +
      `Total GST Collected: ₹${Number(analytics.totalGst || 0).toFixed(2)} (${slabText || "none"})\n` +
      `Payments: UPI ₹${upi}, Cash ₹${cash}\n` +
      `Stock-In Purchases: ${stockInBills.length} bills, ₹${stockInTotal} | Online Orders: ${onlineBills.length} bills, ₹${onlineTotal}\n` +
      `Active Cart: ${cartSummary.itemCount || 0} items, ₹${Math.round(cartSummary.grandTotal || 0)}\n` +
      `Alert Thresholds: Low Stock <= ${lowLimit} pcs, Expiry Window <= ${expDays} days\n` +
      `Settings: Default Pay=${settings.defaultPayment || "UPI"}, Default GST=${settings.defaultGst ?? 5}%, Default Disc=${settings.defaultDiscount ?? 0}%`
  });

  // 2. Expiring & Low-Stock Rollup chunk
  const expiringList = products
    .map((p) => ({ ...p, days: getDaysUntil(p.expiry) }))
    .filter((p) => p.days <= expDays)
    .sort((a, b) => a.days - b.days);
  const lowList = products
    .filter((p) => (p.stock ?? 0) <= lowLimit)
    .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0));

  chunks.push({
    id: "alerts-rollup",
    kind: "alerts",
    priority: 5,
    tags: "expiry expire expiring expired meyad low stock kom alert reorder risk batch batches",
    text:
      `[INVENTORY ALERTS]\n` +
      `Expiring within ${expDays}d (${expiringList.length} SKUs): ` +
      (expiringList.length
        ? expiringList.map((p) => `${p.name} [${p.sku}] ${p.stock}pcs exp:${p.expiry} (${p.days}d)`).join("; ")
        : "None") +
      `\nLow Stock <= ${lowLimit} pcs (${lowList.length} SKUs): ` +
      (lowList.length
        ? lowList.map((p) => `${p.name} [${p.sku}] ${p.stock}pcs cost:₹${p.cost}`).join("; ")
        : "None")
  });

  // 3. Individual Product chunks (including FEFO batches!)
  for (const p of products) {
    const batchInfo =
      Array.isArray(p.batches) && p.batches.length > 0
        ? p.batches.map((b) => `${b.qty}pcs@${b.expiry}`).join(", ")
        : `${p.stock ?? 0}pcs@${p.expiry || "N/A"}`;
    const profitUnit = (Number(p.price) || 0) - (Number(p.cost) || 0);
    chunks.push({
      id: `prod-${p.sku}`,
      kind: "product",
      sku: String(p.sku || "").toLowerCase(),
      name: String(p.name || "").toLowerCase(),
      tags: `product item stock price cost mrp gst profit margin expiry batch ${p.sku} ${p.name} ${p.group} ${p.tab || ""}`.toLowerCase(),
      text:
        `[PRODUCT ${p.sku}] ${p.name} (${p.unit || "1 pc"}) | Dept: ${p.group} | Tab: ${p.tab || "all"} | ` +
        `Sell: ₹${p.price} | MRP: ₹${p.mrp || p.price} | Cost: ₹${p.cost} | Profit/unit: ₹${profitUnit} | ` +
        `GST: ${p.gst}% | Total Stock: ${p.stock ?? 0} | Next Expiry: ${p.expiry || "N/A"} | Batches(FEFO): ${batchInfo}`
    });
  }

  // 4. Walk-In Bills
  for (const b of bills) {
    const itemsTxt = (b.items || []).map((it) => `${it.name} x${it.qty} @₹${it.price}`).join(", ");
    chunks.push({
      id: `bill-${b.billNo}`,
      kind: "bill",
      billNo: String(b.billNo || "").toLowerCase(),
      tags: `bill invoice walkin customer payment upi cash gst ${b.billNo} ${b.customer} ${b.paymentMode} ${itemsTxt}`.toLowerCase(),
      text:
        `[WALK-IN BILL ${b.billNo}] Date: ${b.date} | Customer: ${b.customer} | Pay: ${b.paymentMode} | ` +
        `Subtotal: ₹${b.subtotal} | GST: ₹${Number(b.gstTotal || 0).toFixed(2)} | Total: ₹${b.grandTotal} | Items: ${itemsTxt}`
    });
  }

  // 5. Stock-In Purchase Bills
  for (const sb of stockInBills) {
    const itemsTxt = (sb.items || []).map((it) => `${it.name} x${it.qty}`).join(", ");
    chunks.push({
      id: `stockin-${sb.billNo}`,
      kind: "stockin",
      billNo: String(sb.billNo || "").toLowerCase(),
      tags: `stockin stock-in purchase supplier wholesale dealer cost ${sb.billNo} ${sb.party} ${sb.paymentMode || ""} ${itemsTxt}`.toLowerCase(),
      text:
        `[STOCK-IN BILL ${sb.billNo}] Date: ${sb.date} | Supplier: ${sb.party} | Total: ₹${sb.grandTotal} | Items: ${itemsTxt}`
    });
  }

  // 6. Online Platform Bills
  for (const ob of onlineBills) {
    const itemsTxt = (ob.items || []).map((it) => `${it.name} x${it.qty}`).join(", ");
    chunks.push({
      id: `online-${ob.billNo}`,
      kind: "online",
      billNo: String(ob.billNo || "").toLowerCase(),
      tags: `online order delivery blinkit swiggy zepto zomato platform ${ob.billNo} ${ob.party} ${ob.status || ""} ${itemsTxt}`.toLowerCase(),
      text:
        `[ONLINE ORDER ${ob.billNo}] Date: ${ob.date} | Platform: ${ob.party} | Status: ${ob.status || "Done"} | Total: ₹${ob.grandTotal} | Items: ${itemsTxt}`
    });
  }

  // 7. Categories & Offers chunks
  if (categories.length > 0) {
    chunks.push({
      id: "categories-meta",
      kind: "categories",
      tags: `category categories department dept ${categories.map((c) => c.title).join(" ")}`.toLowerCase(),
      text: `[DEPARTMENTS] ${categories.map((c) => `${c.title} (${products.filter((p) => p.group === c.id).length} SKUs)`).join(", ")}`
    });
  }
  if (offers.length > 0) {
    chunks.push({
      id: "offers-meta",
      kind: "offers",
      tags: `offer offers discount scheme deal promo ${offers.map((o) => `${o.title} ${o.company || ""}`).join(" ")}`.toLowerCase(),
      text:
        `[ACTIVE OFFERS] ` +
        offers
          .slice(0, 12)
          .map((o) => `${o.title} (${o.company || "Store"}): ${o.badge} -> ₹${o.offerPrice}`)
          .join("; ")
    });
  }

  return chunks;
}

/**
 * Retrieves top-K most relevant knowledge chunks for the user query.
 */
export function retrieveRelevantContext(query, ctx, topK = 12) {
  const fp = [
    ctx?.products?.length || 0,
    ctx?.bills?.length || 0,
    ctx?.stockInBills?.length || 0,
    ctx?.onlineBills?.length || 0,
    Math.round(ctx?.analytics?.totalIncome || 0),
    Math.round((ctx?.analytics?.totalGst || 0) * 100),
    ctx?.cartSummary?.itemCount || 0,
    ctx?.categories?.length || 0,
    ctx?.offers?.length || 0,
    ctx?.settings?.lowStockLimit || 20,
    ctx?.settings?.expiryAlertDays || 45,
    (ctx?.products || []).reduce((s, p) => s + (Number(p.stock) || 0), 0)
  ].join("|");
  if (fp !== _cachedFp) {
    _cachedChunks = buildStoreKnowledgeChunks(ctx);
    _cachedFp = fp;
  }
  const chunks = _cachedChunks;
  const ql = String(query || "").trim().toLowerCase();
  const { base, expanded } = expandTokens(query);

  const scored = chunks.map((ch) => {
    let score = ch.priority || 0;
    if (ch.billNo && ql.includes(ch.billNo)) score += 120;
    if (ch.sku && ql.includes(ch.sku)) score += 120;
    if (ch.name && ch.name.length >= 3 && ql.includes(ch.name)) score += 90;

    for (const t of base) {
      if (ch.tags.includes(t)) score += 8;
      if (ch.text.toLowerCase().includes(t)) score += 4;
    }
    for (const e of expanded) {
      if (ch.tags.includes(e)) score += 3;
    }

    // Broad store questions benefit from seeing all rollups
    if (base.some((w) => ["all", "sob", "full", "report", "summary", "store", "mall"].includes(w))) {
      if (ch.kind === "summary" || ch.kind === "alerts" || ch.kind === "categories") score += 15;
    }
    return { ch, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((x, i) => i < topK && (x.score > 0 || x.ch.kind === "summary" || x.ch.kind === "alerts"));
  const chosen = top.length > 0 ? top : scored.slice(0, Math.min(8, scored.length));

  return {
    contextText: chosen.map((x) => x.ch.text).join("\n\n"),
    count: chosen.length
  };
}

async function callNativeGemini({ apiKey, model, systemPrompt, history, query, timeoutMs = 12000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const contents = [
      ...(history || [])
        .filter((m) => (m.role === "user" || m.role === "ai") && (m.text || m.title))
        .slice(-6)
        .map((m) => ({
          role: m.role === "user" ? "user" : "model",
          parts: [
            {
              text:
                m.role === "user"
                  ? String(m.text)
                  : `${m.title ? m.title + ": " : ""}${m.text || ""}`.trim()
            }
          ]
        })),
      { role: "user", parts: [{ text: String(query) }] }
    ];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 500
        }
      }),
      signal: controller.signal
    });

    if (!res.ok) {
      let errMsg = "";
      try {
        const ej = await res.json();
        errMsg = ej?.error?.message || "";
      } catch {
        // ignore
      }
      const kind =
        res.status === 429
          ? "rate-limit"
          : res.status === 401 || res.status === 403
            ? "auth"
            : `http-${res.status}`;
      return { ok: false, reason: kind, message: errMsg, status: res.status };
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim();
    if (!reply) return { ok: false, reason: "empty" };
    return { ok: true, text: reply, model };
  } catch (err) {
    return { ok: false, reason: err?.name === "AbortError" ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
  }
}

async function callChatCompletion({ baseUrl, apiKey, model, messages, timeoutMs = 11000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    };
    if (baseUrl.includes("openrouter.ai")) {
      headers["HTTP-Referer"] = window.location.origin;
      headers["X-Title"] = "Poumon Mini Mall POS";
    }
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        stream: false,
        messages
      }),
      signal: controller.signal
    });

    if (!res.ok) {
      let errCode = "";
      let errMsg = "";
      try {
        const errJson = await res.json();
        errCode = errJson?.error?.code || "";
        errMsg = errJson?.error?.message || "";
      } catch {
        // ignore non-JSON error body
      }
      const kind =
        res.status === 402 || errCode === "free_quota_exhausted" || errCode === "insufficient_quota"
          ? "quota"
          : res.status === 401
            ? "auth"
            : res.status === 429 || errCode === "free_rate_limited"
              ? "rate-limit"
              : `http-${res.status}`;
      return { ok: false, reason: kind, message: errMsg, status: res.status };
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, reason: "empty" };
    return { ok: true, text: reply, model: data?.model || model };
  } catch (err) {
    return { ok: false, reason: err?.name === "AbortError" ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Queries configured OpenAI-compatible AI provider (DeepSeek / OrcaRouter / OpenRouter)
 * grounded strictly on retrieved store RAG context with automatic fallback chain.
 */
export async function askDeepSeekStoreRag(query, history = [], ctx = {}, options = {}) {
  const { apiKey, model, baseUrl } = getEnvConfig();
  if (!isDeepSeekConfigured()) {
    return { ok: false, reason: "no-key" };
  }

  const { contextText, count } = retrieveRelevantContext(query, ctx, 14);
  const storeName = ctx?.settings?.storeName || "পৌমন মিনি মল";
  const isVoiceMode = Boolean(options?.voiceMode);
  const voiceLangHint = options?.voiceLang || "auto";
  const langInfo = detectNlpLanguage(query, voiceLangHint);
  const langInstruction = buildNlpLanguageInstruction(langInfo, isVoiceMode);

  const lenRule = isVoiceMode
    ? `4. VOICE MODE: Keep it short, warm, and natural to listen to (no bullet lists, no tables, no asterisks).`
    : `4. Keep answers concise (short bullets or 2–5 compact sentences, no filler).`;

  const systemPrompt =
    `You are **Poumon AI**, the smart POS & inventory assistant for **${storeName}** (Poumon Mini Mall).\n` +
    `STRICT RULES:\n` +
    `1. Answer strictly using the LIVE STORE DATA below. Never invent prices, SKUs, bills, or numbers.\n` +
    `2. ${langInstruction}\n` +
    `3. Be crisp, friendly, and practical for a retail mall owner/staff. Quote exact ₹ amounts, SKUs, bill IDs, and FEFO expiry batches when relevant. If something is missing from store data, say so politely.\n` +
    `4. FULL APP CONTROL: If the user explicitly asks to perform a store action (create/save bill, add/remove cart items, navigate, change theme, open scanner/add-item/offer, print receipt, update price, add stock), append EXACTLY ONE action tag at the very end:\n` +
    `   - <<<ACTION:{"type":"CREATE_AND_SAVE_BILL","items":[{"name":"Amul Taaza Toned Milk","qty":2}],"paymentMode":"Cash","customerName":"Rahul","discount":{"mode":"pct","value":5}}>>>\n` +
    `   - <<<ACTION:{"type":"ADD_TO_CART","items":[{"name":"Harvest Gold White Bread","qty":1}]}>>>\n` +
    `   - <<<ACTION:{"type":"CLEAR_CART"}>>> | <<<ACTION:{"type":"NAVIGATE","target":"home|categories|print|bills|reports|profile"}>>> | <<<ACTION:{"type":"SET_THEME","mode":"day|night|auto"}>>> | <<<ACTION:{"type":"OPEN_MODAL","modal":"addItem|scanner|offer"}>>> | <<<ACTION:{"type":"PRINT_CURRENT"}>>>\n` +
    `${lenRule}\n\n` +
    `=== RETRIEVED LIVE STORE DATA (${count} sources) ===\n${contextText}`;

  const recentTurns = (history || [])
    .filter((m) => (m.role === "user" || m.role === "ai") && (m.text || m.title))
    .slice(-6)
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.role === "user" ? String(m.text) : `${m.title ? m.title + ": " : ""}${m.text || ""}`.trim()
    }));

  const messages = [
    { role: "system", content: systemPrompt },
    ...recentTurns,
    { role: "user", content: String(query) }
  ];

  const candidates = getModelCandidates(model, baseUrl);
  const useNativeGemini = isNativeGemini(baseUrl, apiKey);
  let lastFail = { ok: false, reason: "network" };
  for (const cand of candidates) {
    const attempt = useNativeGemini
      ? await callNativeGemini({ apiKey, model: cand, systemPrompt, history, query })
      : await callChatCompletion({ baseUrl, apiKey, model: cand, messages });
    if (attempt.ok) {
      const { displayText, speechText } = splitDisplayAndSpeech(attempt.text);
      return {
        ok: true,
        text: displayText,
        speechText,
        langMode: langInfo.mode,
        langFamily: langInfo.family,
        model: attempt.model,
        retrievedCount: count
      };
    }
    lastFail = attempt;
    if (attempt.reason === "auth" || attempt.reason === "timeout") break;
  }
  return lastFail;
}
