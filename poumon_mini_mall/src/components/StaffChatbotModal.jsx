import React, { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowUp,
  ArrowRight,
  RotateCcw,
  Plus,
  Receipt,
  Volume2,
  VolumeX,
  Square,
  Mic,
  MicOff,
  AudioLines,
  PhoneOff
} from "lucide-react";
import {
  matchGreetingOrChat,
  tryQuickCalc
} from "../utils/localAiEngine";
import {
  isDeepSeekConfigured,
  askDeepSeekStoreRag
} from "../utils/storeRagEngine";
import {
  parseAppCommand,
  extractLlmActionBlock
} from "../utils/aiAppController";
import {
  speakWithVoxora,
  stopVoxoraPlayback,
  detectVoxoraVoice,
  unlockVoiceEngine,
  hasNativeAndroidVoice,
  getAndroidAudioStatus,
  requestNativeMicPermission,
  getSpeakerTestPhrase
} from "../utils/voxoraVoice";

const WAIT_PHRASE_RE = /\b(wait|hold on|one sec|one second|ek second|ek min|ek minute|darao|dara|ektu darao|thamo|ami bolchi|ruko|roko|ruk ja|main bol raha|main bol rahi|pause)\b|দাঁড়াও|একটু দাঁড়াও|থামো|এক সেকেন্ড|আমি বলছি|रुको|एक सेकंड|थोड़ा रुको|मैं बोल रहा|मैं बोल रही/i;
const TRAILING_CONN_RE = /(\b(and|or|but|so|because|um|uh|ah|the|for|with|about|ar|ba|kintu|je|tahole|ami|amar|ek|ektu|aur|ya|lekin|par|mera|meri|toh|phir)\s*$|\.\.\.$|,$)/i;

function isWaitCommand(text = "") {
  const s = String(text || "").trim();
  if (!s || s.split(/\s+/).length > 8) return false;
  return WAIT_PHRASE_RE.test(s);
}

function getWaitReply(langFamily = "en") {
  if (langFamily === "bn") {
    return "ঠিক আছে, আমি অপেক্ষা করছি। আপনি ধীরে সুস্থে বলুন, আমি শুনছি।";
  }
  if (langFamily === "hi") {
    return "ठीक है, मैं इंतज़ार कर रही हूँ। आप आराम से बोलिए, मैं सुन रही हूँ।";
  }
  return "Sure, take your time — I'm right here listening whenever you're ready.";
}

function getThinkingHint(langFamily = "en") {
  if (langFamily === "bn") return "হুম, দেখছি একটু...";
  if (langFamily === "hi") return "जी, एक सेकंड देख रही हूँ...";
  return "Hmm, checking that for you...";
}

function summarizeEditorialReplyForSpeech(reply) {
  if (!reply) return "";
  const parts = [];
  if (reply.title && reply.eyebrow !== "Lookup") parts.push(reply.title);
  if (reply.text) parts.push(reply.text);
  if (Array.isArray(reply.metrics) && reply.metrics.length > 0) {
    parts.push(
      reply.metrics
        .slice(0, 4)
        .map((m) => `${m.label} ${m.value}`)
        .join(", ")
    );
  }
  if (!reply.text && Array.isArray(reply.rows) && reply.rows.length > 0) {
    parts.push(
      reply.rows
        .slice(0, 3)
        .map((r) => `${r.label}${r.value ? ` ${r.value}` : ""}`)
        .join(", ")
    );
  }
  return parts.join(". ").replace(/\s+/g, " ").trim();
}

const TABS = [
  { id: "ask", label: "Ask" },
  { id: "sales", label: "Sales" },
  { id: "alerts", label: "Alerts" },
  { id: "bills", label: "Bills" }
];

const QUICK_COMMANDS = [
  { code: "01", label: "Today's sales & split", query: "Today's Sales" },
  { code: "02", label: "Expiring inventory risk", query: "Expiring Soon" },
  { code: "03", label: "Low stock reorder list", query: "Low Stock" },
  { code: "04", label: "GST liability & slabs", query: "GST Report" }
];

function fmtINR(num) {
  return `₹${Math.round(Number(num) || 0).toLocaleString("en-IN")}`;
}

function fmtINR2(num) {
  return `₹${(Number(num) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function cleanTextForSpeech(raw = "") {
  return String(raw || "")
    .replace(/\*\*/g, "")
    .replace(/[#`*_~]/g, "")
    .replace(/₹/g, "rupees ")
    .replace(/[•|·]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectSpeechLang(text = "") {
  if (/[\u0980-\u09FF]/.test(text)) return "bn-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  const low = ` ${String(text).toLowerCase()} `;
  const hindiHits = [" hai ", " hain ", " nahi ", " kya ", " kaise ", " kitna ", " kitne ", " aapka ", " aapki ", " mera ", " bhai "].filter((w) =>
    low.includes(w)
  ).length;
  if (hindiHits >= 2) return "hi-IN";
  return "en-IN";
}

const FEMALE_VOICE_HINTS = [
  "neerja",
  "heera",
  "swara",
  "aditi",
  "raveena",
  "tanishaa",
  "nabanita",
  "kalpana",
  "samantha",
  "zira",
  "victoria",
  "karen",
  "moira",
  "tessa",
  "aria",
  "jenny",
  "female",
  "woman",
  "google uk english female"
];

function pickFixedFemaleVoice(targetLang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const prefix = targetLang.slice(0, 2).toLowerCase();
  const isFemale = (v) => {
    const n = `${v.name || ""}`.toLowerCase();
    return FEMALE_VOICE_HINTS.some((h) => n.includes(h));
  };
  const notMale = (v) => {
    const n = `${v.name || ""}`.toLowerCase();
    return !/\b(male|david|mark|ravi|prabhat|madhur|bashkar|pradeep|george|daniel|alex|fred)\b/.test(n);
  };

  return (
    voices.find((v) => v.lang?.toLowerCase() === targetLang.toLowerCase() && isFemale(v)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(prefix) && isFemale(v)) ||
    voices.find((v) => v.lang?.toLowerCase() === targetLang.toLowerCase() && notMale(v)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(prefix) && notMale(v)) ||
    voices.find((v) => v.lang?.toLowerCase() === "en-in" && isFemale(v)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith("en") && isFemale(v)) ||
    voices.find((v) => notMale(v)) ||
    voices[0]
  );
}

function getDaysUntil(dateStr) {
  if (!dateStr || dateStr === "N/A") return 9999;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 9999;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((d - now) / (1000 * 60 * 60 * 24));
}

function findProductImage(products, nameOrId) {
  if (!Array.isArray(products)) return null;
  const match =
    products.find((p) => p.id === nameOrId) ||
    products.find((p) => p.name.toLowerCase() === String(nameOrId || "").toLowerCase());
  return match?.image || null;
}

function buildEditorialReply(query, ctx) {
  const { products, bills, stockInBills, onlineBills, analytics, cartSummary } = ctx;
  const q = query.trim().toLowerCase();

  // 1. Specific bill lookup
  const shortNum = q.match(/\b0\d{3}\b/)?.[0];
  const billMatch = bills.find(
    (b) =>
      b.billNo.toLowerCase() === q ||
      q.includes(b.billNo.toLowerCase()) ||
      (shortNum && b.billNo.endsWith(shortNum))
  );
  if (billMatch) {
    return {
      accent: "forest",
      eyebrow: "Invoice Record",
      title: billMatch.billNo,
      meta: `${billMatch.customer} · ${billMatch.date} · ${billMatch.paymentMode}`,
      rows: (billMatch.items || []).map((it) => ({
        img: findProductImage(products, it.id) || findProductImage(products, it.name),
        label: `${it.name} × ${it.qty}`,
        sub: `GST ${it.gst || 0}%`,
        value: fmtINR2(it.price * it.qty)
      })),
      totals: [
        { label: "Subtotal", value: fmtINR2(billMatch.subtotal) },
        { label: "GST", value: fmtINR2(billMatch.gstTotal) },
        { label: "Total", value: fmtINR2(billMatch.grandTotal), strong: true }
      ],
      actions: [{ label: `Open & Print ${billMatch.billNo}`, type: "bill", payload: billMatch }]
    };
  }

  // 2. Quick Counter Calculator (e.g. "245*3", "500 - 257", "18% of 1000")
  const calc = tryQuickCalc(query);
  if (calc) {
    return {
      accent: "forest",
      eyebrow: "Counter Calculator",
      title: `₹${calc.result.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`,
      meta: calc.expr
    };
  }

  // 3. Greetings, Thanks, Bye & Help (handles "hii", "helooo", "hy", "hlw", etc.)
  const chatKind = matchGreetingOrChat(query);
  if (chatKind === "greeting") {
    return {
      accent: "forest",
      eyebrow: "Shift Desk",
      title: "Hello — ready to help",
      text: `Currently ${analytics.billCount} bills recorded totaling ${fmtINR(analytics.totalIncome)} (${fmtINR(analytics.netProfit)} net profit). Ask for sales, GST, low stock, expiring items, invoices, or any product.`,
      actions: [
        { label: "Today's Sales", type: "prompt", payload: "Today's Sales" },
        { label: "Expiring Soon", type: "prompt", payload: "Expiring Soon" }
      ]
    };
  }
  if (chatKind === "thanks") {
    return {
      accent: "forest",
      eyebrow: "Shift Desk",
      title: "You're welcome",
      text: "Let me know if you need another bill lookup, GST check, or quick calculation."
    };
  }
  if (chatKind === "bye") {
    return {
      accent: "forest",
      eyebrow: "Shift Desk",
      title: "Shift summary saved",
      text: `Final snapshot: ${analytics.billCount} bills · ${fmtINR(analytics.totalIncome)} sales · ${fmtINR(analytics.netProfit)} profit.`
    };
  }
  if (chatKind === "help") {
    return {
      accent: "forest",
      eyebrow: "Shift Lookup",
      title: "What you can ask",
      text: "Sales totals, UPI/Cash split, P&L margin, GST slabs, low stock, expiring goods, online/stock-in bills, invoice IDs (PM-2026-0104), product prices (milk, oil, earbuds), or quick math (18% of 1000).",
      actions: [
        { label: "Today's Sales", type: "prompt", payload: "Today's Sales" },
        { label: "GST Report", type: "prompt", payload: "GST Report" }
      ]
    };
  }

  // 3. Today's Sales
  if (/(sale|sales|income|bikri|sell|earn|upi|cash|revenue|today|ajker)/.test(q)) {
    const avg = analytics.billCount > 0 ? analytics.totalIncome / analytics.billCount : 0;
    const upi = analytics.payModes?.UPI || 0;
    const cash = analytics.payModes?.Cash || 0;
    const totalPay = upi + cash || 1;
    const upiPct = Math.round((upi / totalPay) * 100);
    return {
      accent: "forest",
      eyebrow: "Shift Statement",
      title: "Today's Sales",
      meta: `${analytics.billCount} invoices recorded`,
      metrics: [
        { label: "Gross Sales", value: fmtINR(analytics.totalIncome), tone: "forest" },
        { label: "Average Bill", value: fmtINR(avg) },
        { label: "Net Profit", value: fmtINR(analytics.netProfit), tone: "forest" },
        { label: "Margin", value: `${analytics.marginPct}%` }
      ],
      rows: [
        { label: "UPI Payments", sub: `${upiPct}% of total`, value: fmtINR(upi) },
        { label: "Cash Collected", sub: `${100 - upiPct}% of total`, value: fmtINR(cash) }
      ],
      actions: [
        { label: "Open Reports", type: "nav", payload: "reports" },
        { label: "All Bills", type: "nav", payload: "bills" }
      ]
    };
  }

  // 4. Profit & Loss
  if (/(profit|loss|margin|lav|labh|khoroch|cogs|cost)/.test(q) && !/stock-?in|purchase|mal dhuk/.test(q)) {
    const topMargin = [...products]
      .sort((a, b) => b.price - b.cost - (a.price - a.cost))
      .slice(0, 4);
    return {
      accent: "forest",
      eyebrow: "Profit & Loss",
      title: `${analytics.marginPct}% Net Margin`,
      metrics: [
        { label: "Income", value: fmtINR(analytics.totalIncome) },
        { label: "COGS / Cost", value: fmtINR(analytics.totalCost), tone: "terracotta" },
        { label: "GST Tax", value: fmtINR2(analytics.totalGst) },
        { label: "Net Profit", value: fmtINR(analytics.netProfit), tone: "forest" }
      ],
      rows: topMargin.map((p) => ({
        img: p.image,
        label: p.name,
        sub: `Sell ₹${p.price} · Cost ₹${p.cost}`,
        value: `+₹${p.price - p.cost}`,
        tone: "forest"
      })),
      actions: [{ label: "Full P&L Report", type: "nav", payload: "reports" }]
    };
  }

  // 5. GST Report
  if (/(gst|tax|cgst|sgst|slab|ledger)/.test(q)) {
    const half = (analytics.totalGst || 0) / 2;
    const slabs = Object.keys(analytics.gstSlabs || {})
      .map(Number)
      .sort((a, b) => a - b);
    return {
      accent: "forest",
      eyebrow: "Tax Ledger",
      title: "GST Liability",
      meta: "CGST + SGST split payable",
      metrics: [
        { label: "Total GST", value: fmtINR2(analytics.totalGst), tone: "forest" },
        { label: "CGST", value: fmtINR2(half) },
        { label: "SGST", value: fmtINR2(half) }
      ],
      rows:
        slabs.length > 0
          ? slabs.map((s) => ({
              label: s === 0 ? "0% Exempt" : `${s}% GST`,
              sub: s === 0 ? "Essential goods" : `${s / 2}% CGST + ${s / 2}% SGST`,
              value: fmtINR2(analytics.gstSlabs[s])
            }))
          : [{ label: "No taxable bills yet", value: "₹0.00" }],
      actions: [{ label: "Open GST Ledger", type: "nav", payload: "reports" }]
    };
  }

  // 6. Low Stock
  if (/(low|kom|short|reorder|stock out|out of stock)/.test(q)) {
    const lowItems = products
      .filter((p) => (p.stock ?? 0) <= 20)
      .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0));
    if (lowItems.length === 0) {
      return {
        accent: "forest",
        eyebrow: "Stock Check",
        title: "Inventory levels healthy",
        text: "No active SKU is currently at or below 20 pieces.",
        actions: [{ label: "Open Inventory", type: "nav", payload: "categories" }]
      };
    }
    return {
      accent: "oxblood",
      eyebrow: "Reorder Notice",
      title: `${lowItems.length} Low Stock Items`,
      meta: "Threshold: ≤ 20 pieces",
      rows: lowItems.slice(0, 6).map((p) => ({
        img: p.image,
        label: p.name,
        sub: p.sku,
        value: `${p.stock} pcs`,
        tone: (p.stock ?? 0) <= 15 ? "oxblood" : "terracotta"
      })),
      actions: [{ label: "Manage Stock", type: "nav", payload: "categories" }]
    };
  }

  // 7. Expiring Soon
  if (/(expir|meead|date|waste|risk|nosto)/.test(q)) {
    const expiring = products
      .map((p) => ({ ...p, days: getDaysUntil(p.expiry) }))
      .filter((p) => p.days <= 45)
      .sort((a, b) => a.days - b.days);
    if (expiring.length === 0) {
      return {
        accent: "forest",
        eyebrow: "Expiry Audit",
        title: "No near-term expiry",
        text: "All tracked products have more than 45 days of shelf life remaining.",
        actions: [{ label: "Open Inventory", type: "nav", payload: "categories" }]
      };
    }
    const riskVal = expiring.reduce((s, p) => s + (p.stock || 0) * (p.cost || 0), 0);
    return {
      accent: "terracotta",
      eyebrow: "Expiry Audit",
      title: `${expiring.length} Items Flagged`,
      meta: `Window: next 45 days`,
      metrics: [
        { label: "Flagged SKUs", value: String(expiring.length), tone: "terracotta" },
        { label: "Cost at Risk", value: fmtINR(riskVal), tone: "oxblood" }
      ],
      rows: expiring.slice(0, 6).map((p) => ({
        img: p.image,
        label: p.name,
        sub: `${p.expiry} · ${p.stock} pcs`,
        value: p.days <= 0 ? "Expired" : `${p.days}d left`,
        tone: p.days <= 5 ? "oxblood" : p.days <= 14 ? "terracotta" : "forest"
      })),
      actions: [{ label: "Review Stock", type: "nav", payload: "categories" }]
    };
  }

  // 8. Online Orders
  if (/(online|blinkit|swiggy|zepto|zomato|delivery|website)/.test(q)) {
    const totalOnline = onlineBills.reduce((s, b) => s + (b.grandTotal || 0), 0);
    return {
      accent: "forest",
      eyebrow: "Online Channels",
      title: `${onlineBills.length} Dispatch Orders`,
      metrics: [
        { label: "Orders", value: String(onlineBills.length) },
        { label: "Total Value", value: fmtINR2(totalOnline), tone: "forest" }
      ],
      rows: onlineBills.slice(0, 5).map((b) => ({
        label: `${b.party} · ${b.billNo}`,
        sub: `${b.date} · ${b.paymentMode}`,
        value: fmtINR2(b.grandTotal)
      })),
      actions: [{ label: "Open Bills Hub", type: "nav", payload: "bills" }]
    };
  }

  // 9. Stock-In Purchase Bills
  if (/(stock-?in|purchase|supplier|mal dhuk|wholesale)/.test(q)) {
    const totalIn = stockInBills.reduce((s, b) => s + (b.grandTotal || 0), 0);
    const totalGst = stockInBills.reduce((s, b) => s + (b.gstTotal || 0), 0);
    return {
      accent: "forest",
      eyebrow: "Supplier Ledger",
      title: `${stockInBills.length} Stock-In Bills`,
      metrics: [
        { label: "Purchase Cost", value: fmtINR2(totalIn) },
        { label: "Input GST", value: fmtINR2(totalGst), tone: "forest" }
      ],
      rows: stockInBills.slice(0, 5).map((b) => ({
        label: b.party,
        sub: `${b.billNo} · ${b.date}`,
        value: fmtINR2(b.grandTotal)
      })),
      actions: [{ label: "Open Bills Hub", type: "nav", payload: "bills" }]
    };
  }

  // 10. Top Products
  if (/(top|best|popular|most|demand|seller)/.test(q)) {
    const qtyMap = {};
    for (const b of bills) {
      for (const it of b.items || []) {
        qtyMap[it.name] = (qtyMap[it.name] || 0) + (it.qty || 1);
      }
    }
    const sold = Object.entries(qtyMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const highValue = [...products].sort((a, b) => b.price - a.price).slice(0, 3);
    return {
      accent: "forest",
      eyebrow: "Performance",
      title: sold.length > 0 ? "Most Sold Today" : "Highest Ticket SKUs",
      rows:
        sold.length > 0
          ? sold.map(([name, qty]) => ({
              img: findProductImage(products, name),
              label: name,
              value: `${qty} sold`,
              tone: "forest"
            }))
          : highValue.map((p) => ({
              img: p.image,
              label: p.name,
              sub: p.sku,
              value: fmtINR(p.price)
            })),
      actions: [{ label: "Open Reports", type: "nav", payload: "reports" }]
    };
  }

  // 11. Active Cart
  if (/(cart|banao|checkout|current bill)/.test(q)) {
    if (cartSummary.itemCount === 0) {
      return {
        accent: "forest",
        eyebrow: "Active Cart",
        title: "No items queued",
        text: "Add products from Home or open any saved invoice from the Bills tab.",
        actions: [{ label: "Go to Home", type: "nav", payload: "home" }]
      };
    }
    return {
      accent: "forest",
      eyebrow: "Active Cart",
      title: `${cartSummary.itemCount} Items in Bill`,
      rows: cartSummary.lineItems.map((it) => ({
        img: it.image,
        label: `${it.name} × ${it.qty}`,
        sub: `GST ${it.gst}%`,
        value: fmtINR2(it.price * it.qty)
      })),
      totals: [
        { label: "Subtotal", value: fmtINR2(cartSummary.subtotal) },
        { label: "GST", value: fmtINR2(cartSummary.gstTotal) },
        { label: "Total", value: fmtINR2(cartSummary.grandTotal), strong: true }
      ],
      actions: [{ label: "Open Bill Page", type: "nav", payload: "print" }]
    };
  }

  // 12. Recent Bills
  if (/(bill|invoice|last bill|recent)/.test(q)) {
    const recent = bills.slice(0, 4);
    return {
      accent: "forest",
      eyebrow: "Invoices",
      title: "Recent Bills",
      metrics: [
        { label: "Walk-In", value: String(bills.length) },
        { label: "Online", value: String(onlineBills.length) },
        { label: "Stock-In", value: String(stockInBills.length) }
      ],
      rows: recent.map((b) => ({
        label: `${b.billNo} · ${b.customer}`,
        sub: `${b.date} · ${b.paymentMode}`,
        value: fmtINR2(b.grandTotal)
      })),
      actions: recent.slice(0, 2).map((b) => ({
        label: `Open ${b.billNo}`,
        type: "bill",
        payload: b
      }))
    };
  }

  // 13. Inventory Overview
  if (/(inventory|total stock|kota mal|product|sku|store info)/.test(q)) {
    const totalPcs = products.reduce((s, p) => s + (p.stock || 0), 0);
    const gstCount = products.filter((p) => (p.gst || 0) > 0).length;
    const invVal = products.reduce((s, p) => s + (p.stock || 0) * (p.cost || 0), 0);
    return {
      accent: "forest",
      eyebrow: "Catalog",
      title: `${products.length} Active SKUs`,
      metrics: [
        { label: "Total Stock", value: `${totalPcs} pcs` },
        { label: "GST / Exempt", value: `${gstCount} / ${products.length - gstCount}` },
        { label: "Cost Value", value: fmtINR(invVal), tone: "forest" }
      ],
      actions: [{ label: "Open Inventory", type: "nav", payload: "categories" }]
    };
  }

  // 14. Product Search
  const prodMatches = products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (q.length >= 3 && p.name.toLowerCase().split(/\s+/).some((w) => q.includes(w) && w.length >= 3))
  );
  if (prodMatches.length > 0) {
    const top = prodMatches.slice(0, 3);
    return {
      accent: "forest",
      eyebrow: "Catalog Lookup",
      title: `${prodMatches.length} Match${prodMatches.length > 1 ? "es" : ""}`,
      rows: top.map((p) => ({
        img: p.image,
        label: p.name,
        sub: `${p.sku} · Stock ${p.stock} · Cost ₹${p.cost} · GST ${p.gst}% · Exp ${p.expiry || "N/A"}`,
        value: `₹${p.price}`,
        tone: "forest"
      })),
      actions: top.slice(0, 2).map((p) => ({
        label: `Add ${p.name.split(" ").slice(0, 2).join(" ")}`,
        type: "addCart",
        payload: p
      }))
    };
  }

  // 15. Fallback
  return {
    accent: "terracotta",
    eyebrow: "Lookup",
    title: "No exact match",
    text: `Nothing matched "${query}". Try sales, GST, low stock, expiring soon, an invoice ID like PM-2026-0104, or a product name.`,
    actions: [
      { label: "Today's Sales", type: "prompt", payload: "Today's Sales" },
      { label: "Expiring Soon", type: "prompt", payload: "Expiring Soon" }
    ]
  };
}

export default function StaffChatbotModal({
  isOpen,
  onClose,
  products,
  bills,
  stockInBills,
  onlineBills,
  analytics,
  cartSummary,
  onOpenBill,
  onAddToCart,
  onNavigate,
  onExecuteAiAction,
  onResetShiftData,
  settings = {},
  categories = [],
  offers = []
}) {
  const lowLimit = Number(settings.lowStockLimit) || 20;
  const expDays = Number(settings.expiryAlertDays) || 45;
  const [activeTab, setActiveTab] = useState("ask");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [autoSpeak, setAutoSpeak] = useState(() => localStorage.getItem("poumon_ai_autospeak") === "1");
  const [liveOpen, setLiveOpen] = useState(false);
  const [livePhase, setLivePhase] = useState("idle"); // idle | listening | thinking | speaking | error
  const [liveLang, setLiveLang] = useState(() => localStorage.getItem("poumon_ai_live_lang") || "auto");
  const [liveTone, setLiveTone] = useState(() => localStorage.getItem("poumon_ai_tone") || "warm");
  const [liveUserText, setLiveUserText] = useState("");
  const [liveAiText, setLiveAiText] = useState("");
  const [liveVoiceName, setLiveVoiceName] = useState("Neerja");
  const [liveError, setLiveError] = useState("");
  const [micMuted, setMicMuted] = useState(false);
  const [liveQuickText, setLiveQuickText] = useState("");
  const [micLevel, setMicLevel] = useState(0);
  const [waitingMore, setWaitingMore] = useState(false);
  const [volumeMutedWarn, setVolumeMutedWarn] = useState(false);
  const [speakerTesting, setSpeakerTesting] = useState(false);
  const resetTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const livePartialRef = useRef("");
  const handleLiveTurnRef = useRef(null);
  const startLiveListenRef = useRef(null);

  const listEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const recognitionRef = useRef(null);
  const liveActiveRef = useRef(false);
  const liveRestartTimerRef = useRef(null);
  const messagesRef = useRef(messages);
  const liveLangRef = useRef(liveLang);
  const liveToneRef = useRef(liveTone);
  const micMutedRef = useRef(micMuted);
  const storeCtxRef = useRef(null);

  messagesRef.current = messages;
  liveLangRef.current = liveLang;
  liveToneRef.current = liveTone;
  micMutedRef.current = micMuted;
  storeCtxRef.current = {
    products,
    bills,
    stockInBills,
    onlineBills,
    analytics,
    cartSummary,
    settings,
    categories,
    offers
  };

  const stopSpeaking = () => {
    stopVoxoraPlayback();
    setSpeakingId(null);
  };

  const stopRecognition = () => {
    if (liveRestartTimerRef.current) {
      clearTimeout(liveRestartTimerRef.current);
      liveRestartTimerRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setWaitingMore(false);
    setMicLevel(0);
    if (hasNativeAndroidVoice() && typeof window.AndroidVoice.stopListening === "function") {
      try {
        window.AndroidVoice.stopListening();
      } catch {
        // ignore
      }
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {
        // ignore abort error
      }
      recognitionRef.current = null;
    }
  };

  const speakMessage = (msgId, rawText, langOverride) => {
    if (speakingId === msgId) {
      stopSpeaking();
      return;
    }
    const clean = String(rawText || "").trim();
    if (!clean) return;
    stopSpeaking();
    setSpeakingId(msgId);
    speakWithVoxora({
      text: clean,
      preferredLang: langOverride || liveLangRef.current || "auto",
      tone: liveToneRef.current || "warm",
      onStart: (meta) => {
        if (meta?.voice) setLiveVoiceName(meta.voice);
      },
      onEnd: () => setSpeakingId((cur) => (cur === msgId ? null : cur)),
      onError: () => setSpeakingId((cur) => (cur === msgId ? null : cur))
    });
  };

  const handleLiveTurn = async (spokenText) => {
    const clean = String(spokenText || "").trim();
    if (!clean || !liveActiveRef.current) return;

    stopRecognition();
    stopSpeaking();
    setLiveError("");
    setLiveUserText(clean);
    livePartialRef.current = "";

    const detected = detectVoxoraVoice(clean, liveLangRef.current);
    const turnLang = detected.locale.startsWith("bn")
      ? "bn"
      : detected.locale.startsWith("hi")
        ? "hi"
        : "en";

    // Handle explicit "wait / darao / ruko / ami bolchi" human pause cues warmly
    if (isWaitCommand(clean)) {
      const waitMsg = getWaitReply(turnLang);
      setLiveVoiceName(detected.label);
      setLiveAiText(waitMsg);
      setLivePhase("speaking");
      speakWithVoxora({
        text: waitMsg,
        preferredLang: turnLang,
        tone: liveToneRef.current,
        onStart: (meta) => {
          if (meta?.voice) setLiveVoiceName(meta.voice);
        },
        onEnd: () => {
          if (!liveActiveRef.current || micMutedRef.current) {
            setLivePhase("idle");
            return;
          }
          liveRestartTimerRef.current = setTimeout(() => {
            if (liveActiveRef.current && !micMutedRef.current) {
              startLiveListening();
            }
          }, 550);
        },
        onError: () => {
          if (!liveActiveRef.current) return;
          setLivePhase("idle");
        }
      });
      return;
    }

    setLiveAiText(getThinkingHint(turnLang));
    setLivePhase("thinking");

    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg = { id: `u-${Date.now()}`, role: "user", text: clean, time: nowTime };
    const histSnapshot = messagesRef.current;
    setMessages((prev) => [...prev, userMsg]);

    const ctx = storeCtxRef.current || {};
    // 1. Check instant deterministic NLP App-Control commands FIRST (billing, cart, theme, nav, print, price, stock!)
    const parsedCmd = parseAppCommand(clean, ctx, liveLangRef.current);
    if (parsedCmd && typeof onExecuteAiAction === "function") {
      setLiveAiText(parsedCmd.replyText || "Done!");
      setLivePhase("thinking");
      const execRes = await onExecuteAiAction(parsedCmd, turnLang);
      if (!liveActiveRef.current) return;
      const finalSpoken = execRes?.spokenReply || parsedCmd.replyText || "Done.";
      const pickedAct = detectVoxoraVoice(finalSpoken, turnLang);
      setLiveVoiceName(pickedAct.label);
      setLiveAiText(finalSpoken);
      setMessages((prev) => [
        ...prev,
        {
          id: `act-${Date.now()}`,
          role: "ai",
          accent: execRes?.ok === false ? "amber" : "forest",
          eyebrow: execRes?.ok === false ? "Action Needed" : "Action Done",
          title: execRes?.title || parsedCmd.title || "Done",
          text: execRes?.text || finalSpoken,
          speechText: finalSpoken,
          langFamily: turnLang,
          actions: execRes?.actions || [],
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]);
      if (parsedCmd.type === "CLOSE_AI") {
        setLiveOpen(false);
        liveActiveRef.current = false;
        return;
      }
      setLivePhase("speaking");
      speakWithVoxora({
        text: finalSpoken,
        preferredLang: turnLang,
        tone: liveToneRef.current,
        onStart: (meta) => {
          if (meta?.voice) setLiveVoiceName(meta.voice);
        },
        onEnd: () => {
          if (!liveActiveRef.current || micMutedRef.current) {
            setLivePhase("idle");
            return;
          }
          liveRestartTimerRef.current = setTimeout(() => {
            if (liveActiveRef.current && !micMutedRef.current) startLiveListening();
          }, 580);
        },
        onError: () => {
          if (liveActiveRef.current) setLivePhase("idle");
        }
      });
      return;
    }

    const localReply = buildEditorialReply(clean, ctx);
    let replyText = "";
    let speechOut = "";
    let replyLangFamily = liveLangRef.current;

    if (isDeepSeekConfigured() && !tryQuickCalc(clean)) {
      const ragRes = await askDeepSeekStoreRag(clean, histSnapshot, ctx, {
        voiceMode: true,
        voiceLang: liveLangRef.current
      });
      if (!liveActiveRef.current) return;
      if (ragRes.ok && ragRes.text) {
        const { cleanText, action } = extractLlmActionBlock(ragRes.text);
        replyText = cleanText || ragRes.text;
        speechOut = extractLlmActionBlock(ragRes.speechText || ragRes.text).cleanText || replyText;
        replyLangFamily = ragRes.langFamily || liveLangRef.current;
        if (action && typeof onExecuteAiAction === "function") {
          const llmExec = await onExecuteAiAction(action, turnLang);
          if (llmExec?.spokenReply) {
            replyText = llmExec.text || replyText;
            speechOut = llmExec.spokenReply;
          }
        }
      }
    }

    if (!replyText) {
      replyText = summarizeEditorialReplyForSpeech(localReply);
      speechOut = replyText;
    }
    if (!liveActiveRef.current) return;

    const picked = detectVoxoraVoice(speechOut, replyLangFamily);
    setLiveVoiceName(picked.label);
    setLiveAiText(replyText);

    const msgId = `a-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: msgId,
        role: "ai",
        accent: localReply.accent || "forest",
        eyebrow: "Poumon AI",
        text: replyText,
        speechText: speechOut,
        langFamily: replyLangFamily,
        actions: localReply.actions || [],
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ]);

    setLivePhase("speaking");
    speakWithVoxora({
      text: speechOut,
      preferredLang: replyLangFamily,
      tone: liveToneRef.current,
      onStart: (meta) => {
        if (meta?.voice) setLiveVoiceName(meta.voice);
      },
      onEnd: () => {
        if (!liveActiveRef.current) return;
        if (micMutedRef.current) {
          setLivePhase("idle");
          return;
        }
        // Natural anti-echo gap before auto-listening for the next human turn
        liveRestartTimerRef.current = setTimeout(() => {
          if (liveActiveRef.current && !micMutedRef.current) {
            startLiveListening();
          }
        }, 620);
      },
      onError: () => {
        if (!liveActiveRef.current) return;
        setLivePhase("idle");
      }
    });
  };

  const startLiveListening = () => {
    if (!liveActiveRef.current || micMutedRef.current) return;
    stopRecognition();
    livePartialRef.current = "";
    const langCode =
      liveLangRef.current === "bn"
        ? "bn-IN"
        : liveLangRef.current === "hi"
          ? "hi-IN"
          : "en-IN";

    // Path 1: Native Android OS SpeechRecognizer (reliable on all Android phones / APK!)
    if (hasNativeAndroidVoice() && typeof window.AndroidVoice.startListening === "function") {
      setLiveError("");
      setWaitingMore(false);
      setLivePhase("listening");
      try {
        window.AndroidVoice.startListening(langCode);
      } catch {
        setLivePhase("idle");
      }
      return;
    }

    // Path 2: Browser Web SpeechRecognition fallback
    const SpeechRec =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SpeechRec) {
      setLiveError("Voice mic isn't supported here — type below or use Chrome / Android APK.");
      setLivePhase("error");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = langCode;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;

    let finalTranscript = "";
    let interimTranscript = "";
    let submitted = false;

    const scheduleHumanEndOfTurn = () => {
      const soFar = (finalTranscript || interimTranscript).trim();
      if (!soFar || submitted) return;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      const isTrailing = TRAILING_CONN_RE.test(soFar);
      const waitMs = isTrailing ? 2800 : 1650;
      setWaitingMore(isTrailing);
      silenceTimerRef.current = setTimeout(() => {
        if (!liveActiveRef.current || submitted) return;
        const best = (finalTranscript || interimTranscript).trim();
        if (best) {
          submitted = true;
          stopRecognition();
          handleLiveTurn(best);
        }
      }, waitMs);
    };

    rec.onresult = (event) => {
      let interim = "";
      let fin = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) fin += chunk;
        else interim += chunk;
      }
      if (fin) finalTranscript = `${finalTranscript} ${fin}`.trim();
      interimTranscript = interim.trim();
      const liveText = (finalTranscript || interimTranscript).trim();
      livePartialRef.current = liveText;
      setLiveUserText(liveText);
      scheduleHumanEndOfTurn();
    };

    rec.onerror = (ev) => {
      if (!liveActiveRef.current) return;
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        setLiveError("Mic permission blocked. Allow Microphone in phone Settings.");
        setLivePhase("error");
        return;
      }
      if (ev.error === "audio-capture") {
        setLiveError("No working microphone detected on this device.");
        setLivePhase("error");
        return;
      }
      if (ev.error === "network") {
        setLiveError("Speech needs internet. Try again or type below.");
        setLivePhase("error");
        return;
      }
      if (ev.error === "no-speech") {
        liveRestartTimerRef.current = setTimeout(() => {
          if (liveActiveRef.current && !micMutedRef.current && !submitted) {
            startLiveListening();
          }
        }, 320);
        return;
      }
      setLivePhase("idle");
    };

    rec.onend = () => {
      if (recognitionRef.current === rec) recognitionRef.current = null;
      if (!liveActiveRef.current) return;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      const best = (finalTranscript || interimTranscript).trim();
      if (best && !submitted) {
        submitted = true;
        handleLiveTurn(best);
      } else if (!submitted && !micMutedRef.current) {
        setLivePhase("idle");
      }
    };

    recognitionRef.current = rec;
    setLiveError("");
    setWaitingMore(false);
    setLivePhase("listening");
    try {
      rec.start();
    } catch {
      setLivePhase("idle");
    }
  };

  handleLiveTurnRef.current = handleLiveTurn;
  startLiveListenRef.current = startLiveListening;

  // Bind native Android SpeechRecognizer events (live partials, RMS volume orb, silence wait)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    window.__androidRecEvent = (evt) => {
      if (!evt || !liveActiveRef.current) return;
      if (evt.type === "rms") {
        setMicLevel(Math.max(0, Math.min(1, Number(evt.rms) || 0)));
        return;
      }
      if (evt.type === "partial" && evt.text) {
        const t = String(evt.text).trim();
        livePartialRef.current = t;
        setLiveUserText(t);
        setWaitingMore(TRAILING_CONN_RE.test(t));
        return;
      }
      if (evt.type === "final") {
        setMicLevel(0);
        const best = String(evt.text || livePartialRef.current || "").trim();
        livePartialRef.current = "";
        if (best) {
          if (TRAILING_CONN_RE.test(best)) {
            setWaitingMore(true);
            liveRestartTimerRef.current = setTimeout(() => {
              if (liveActiveRef.current && handleLiveTurnRef.current) {
                handleLiveTurnRef.current(best);
              }
            }, 950);
          } else if (handleLiveTurnRef.current) {
            handleLiveTurnRef.current(best);
          }
        } else if (!micMutedRef.current && startLiveListenRef.current) {
          liveRestartTimerRef.current = setTimeout(() => {
            if (liveActiveRef.current && !micMutedRef.current && startLiveListenRef.current) {
              startLiveListenRef.current();
            }
          }, 360);
        } else {
          setLivePhase("idle");
        }
        return;
      }
      if (evt.type === "error") {
        setMicLevel(0);
        const code = String(evt.error || "");
        if (code === "not-allowed") {
          requestNativeMicPermission();
          setLiveError("Allow Microphone permission in Android Settings, then tap Speak.");
          setLivePhase("error");
          return;
        }
        if (code === "network") {
          setLiveError("Speech recognition needs internet — you can also type below.");
          setLivePhase("error");
          return;
        }
        if (code === "audio-capture") {
          setLiveError("Microphone unavailable on this phone.");
          setLivePhase("error");
          return;
        }
        if (code === "no-speech") {
          liveRestartTimerRef.current = setTimeout(() => {
            if (liveActiveRef.current && !micMutedRef.current && startLiveListenRef.current) {
              startLiveListenRef.current();
            }
          }, 380);
          return;
        }
        setLivePhase("idle");
      }
    };
    return () => {
      if (window.__androidRecEvent) delete window.__androidRecEvent;
    };
  }, []);

  const handleTestSpeaker = () => {
    unlockVoiceEngine();
    stopRecognition();
    stopSpeaking();
    const audioStatus = getAndroidAudioStatus();
    if (audioStatus && audioStatus.musicVol === 0) {
      setVolumeMutedWarn(true);
    } else {
      setVolumeMutedWarn(false);
    }
    const phrase = getSpeakerTestPhrase(liveLangRef.current);
    setSpeakerTesting(true);
    setLivePhase("speaking");
    setLiveAiText(phrase);
    speakWithVoxora({
      text: phrase,
      preferredLang: liveLangRef.current,
      tone: liveToneRef.current,
      onStart: (meta) => {
        if (meta?.voice) setLiveVoiceName(meta.voice);
      },
      onEnd: () => {
        setSpeakerTesting(false);
        if (liveActiveRef.current && !micMutedRef.current) {
          liveRestartTimerRef.current = setTimeout(() => {
            if (liveActiveRef.current && !micMutedRef.current) {
              startLiveListening();
            }
          }, 550);
        } else {
          setLivePhase("idle");
        }
      },
      onError: () => {
        setSpeakerTesting(false);
        setLiveError("Speaker output unavailable — check phone media volume.");
        setLivePhase("error");
      }
    });
  };

  const openLiveMode = () => {
    unlockVoiceEngine();
    stopSpeaking();
    stopRecognition();
    liveActiveRef.current = true;
    setLiveOpen(true);
    setLiveError("");
    setLiveUserText("");
    setLiveQuickText("");
    setMicMuted(false);
    micMutedRef.current = false;
    const audioStatus = getAndroidAudioStatus();
    setVolumeMutedWarn(Boolean(audioStatus && audioStatus.musicVol === 0));
    const picked = detectVoxoraVoice("", liveLangRef.current);
    setLiveVoiceName(picked.label);
    const greet =
      liveLangRef.current === "bn"
        ? "হ্যাঁ, বলুন! আমি শুনছি—আজকের সেল, স্টক বা বিল সম্পর্কে কী জানতে চান?"
        : liveLangRef.current === "hi"
          ? "जी बोलिए! मैं सुन रही हूँ—आज की सेल, स्टॉक या बिल के बारे में क्या जानना चाहते हैं?"
          : "Hi, I'm listening! Ask naturally about today's sales, stock, GST, or any bill.";
    setLiveAiText(greet);
    setTimeout(() => {
      if (liveActiveRef.current) startLiveListening();
    }, 220);
  };

  const closeLiveMode = () => {
    liveActiveRef.current = false;
    stopRecognition();
    stopSpeaking();
    setLiveOpen(false);
    setLivePhase("idle");
    setLiveError("");
  };

  const handleOrbTap = () => {
    if (livePhase === "speaking") {
      // Barge-in / interrupt immediately and listen again
      stopSpeaking();
      if (!micMutedRef.current) startLiveListening();
      else setLivePhase("idle");
    } else if (livePhase === "listening") {
      const text = liveUserText.trim();
      stopRecognition();
      if (text) handleLiveTurn(text);
      else setLivePhase("idle");
    } else if (livePhase === "idle" || livePhase === "error") {
      setMicMuted(false);
      micMutedRef.current = false;
      liveActiveRef.current = true;
      startLiveListening();
    }
  };

  // Stop speech, mic & lock background page scroll while Poumon AI is open
  useEffect(() => {
    if (!isOpen) {
      closeLiveMode();
      return;
    }
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      closeLiveMode();
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isOpen]);

  // Preload system voices list
  useEffect(() => {
    unlockVoiceEngine();
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const liveData = useMemo(() => {
    const expiring = products
      .map((p) => ({ ...p, days: getDaysUntil(p.expiry) }))
      .filter((p) => p.days <= expDays)
      .sort((a, b) => a.days - b.days);
    const lowStock = products
      .filter((p) => (p.stock ?? 0) <= lowLimit)
      .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0));
    const expiryRisk = expiring.reduce((s, p) => s + (p.stock || 0) * (p.cost || 0), 0);
    const topMargin = [...products]
      .sort((a, b) => b.price - b.cost - (a.price - a.cost))
      .slice(0, 4);
    const upi = analytics.payModes?.UPI || 0;
    const cash = analytics.payModes?.Cash || 0;
    const payTotal = upi + cash || 1;
    const upiPct = Math.round((upi / payTotal) * 100);
    return {
      expiring,
      lowStock,
      expiryRisk,
      topMargin,
      upi,
      cash,
      upiPct,
      alertCount: expiring.length + lowStock.length
    };
  }, [products, analytics, lowLimit, expDays]);

  useEffect(() => {
    if (!isOpen || activeTab !== "ask") return;
    setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, [messages, isTyping, isOpen, activeTab]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const sendMessage = async (textToSend) => {
    const clean = String(textToSend ?? input).trim();
    if (!clean) return;
    setActiveTab("ask");
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg = { id: `u-${Date.now()}`, role: "user", text: clean, time: nowTime };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setIsTyping(true);

    const storeCtx = {
      products,
      bills,
      stockInBills,
      onlineBills,
      analytics,
      cartSummary,
      settings,
      categories,
      offers
    };

    const detectedChat = detectVoxoraVoice(clean, liveLangRef.current);
    const chatLangFam = detectedChat.locale.startsWith("bn")
      ? "bn"
      : detectedChat.locale.startsWith("hi")
        ? "hi"
        : "en";

    // Instant App-Control command check (create bills, add/remove cart, theme, nav, print, price, stock!)
    const parsedCmd = parseAppCommand(clean, storeCtx, liveLangRef.current);
    if (parsedCmd && typeof onExecuteAiAction === "function") {
      const execRes = await onExecuteAiAction(parsedCmd, chatLangFam);
      const msgId = `act-${Date.now()}`;
      const finalOut = execRes?.text || execRes?.spokenReply || parsedCmd.replyText || "Done.";
      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: "ai",
          accent: execRes?.ok === false ? "amber" : "forest",
          eyebrow: execRes?.ok === false ? "Action Needed" : "Action Done",
          title: execRes?.title || parsedCmd.title || "Done",
          text: finalOut,
          speechText: execRes?.spokenReply || finalOut,
          langFamily: chatLangFam,
          actions: execRes?.actions || [],
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]);
      setIsTyping(false);
      if (autoSpeak && parsedCmd.type !== "CLOSE_AI") {
        speakMessage(msgId, execRes?.spokenReply || finalOut, chatLangFam);
      }
      return;
    }

    const localReply = buildEditorialReply(clean, storeCtx);
    const isExactCalc = Boolean(tryQuickCalc(clean));

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    if (isDeepSeekConfigured() && !isExactCalc) {
      const ragRes = await askDeepSeekStoreRag(clean, messages, storeCtx, {
        voiceMode: autoSpeak
      });
      if (ragRes.ok) {
        const msgId = `a-${Date.now()}`;
        const { cleanText, action } = extractLlmActionBlock(ragRes.text);
        const speechOut = extractLlmActionBlock(ragRes.speechText || ragRes.text).cleanText || cleanText;
        const langFam = ragRes.langFamily || "auto";
        let finalTitle = localReply.title && localReply.eyebrow !== "Lookup" ? localReply.title : undefined;
        let finalText = cleanText || ragRes.text;
        let finalActions = localReply.actions || [];
        if (action && typeof onExecuteAiAction === "function") {
          const llmExec = await onExecuteAiAction(action, chatLangFam);
          if (llmExec?.title) finalTitle = llmExec.title;
          if (llmExec?.text) finalText = llmExec.text;
          if (llmExec?.actions?.length) finalActions = llmExec.actions;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: msgId,
            role: "ai",
            accent: localReply.accent || "forest",
            eyebrow: "Poumon AI",
            title: finalTitle,
            text: finalText,
            speechText: speechOut,
            langFamily: langFam,
            actions: finalActions,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          }
        ]);
        setIsTyping(false);
        if (autoSpeak) speakMessage(msgId, speechOut, langFam);
        return;
      }
    }

    typingTimerRef.current = setTimeout(() => {
      const msgId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: "ai",
          ...localReply,
          eyebrow: "Poumon AI",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]);
      setIsTyping(false);
      if (autoSpeak) {
        speakMessage(msgId, `${localReply.title ? localReply.title + ". " : ""}${localReply.text || ""}`);
      }
    }, 220);
  };

  const handleAction = (action) => {
    if (action.type === "prompt") {
      sendMessage(action.payload);
    } else if (action.type === "bill" && onOpenBill) {
      onClose();
      onOpenBill(action.payload);
    } else if (action.type === "addCart" && onAddToCart) {
      onAddToCart(action.payload);
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          role: "ai",
          accent: "forest",
          eyebrow: "Cart Updated",
          title: action.payload.name,
          text: "Added 1 unit to the active billing cart.",
          actions: [{ label: "Open Bill Page", type: "nav", payload: "print" }],
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]);
    } else if (action.type === "nav" && onNavigate) {
      onClose();
      onNavigate(action.payload);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="sheet-overlay no-print"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="fe-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Compact One-Line Mobile Poumon AI Header */}
            <header className="fe-head poumon-ai-head">
              <div className="fe-handle" />
              <div className="fe-head-row pai-oneline-row">
                <div className="fe-brand pai-oneline-brand">
                  <span className="pai-logo-ring">
                    <img src="/images/poumon-logo-circle.png" alt="" />
                  </span>
                  <h3>Poumon AI</h3>
                  <span className="pai-live-pill">
                    <i /> <span>Live</span>
                  </span>
                </div>
                <div className="fe-head-actions pai-oneline-actions">
                  <button
                    type="button"
                    className={`fe-icon-btn pai-live-btn ${liveOpen ? "on" : ""}`}
                    title="Live Voice Conversation"
                    aria-label="Live Voice Mode"
                    onClick={() => (liveOpen ? closeLiveMode() : openLiveMode())}
                  >
                    <AudioLines size={14} />
                  </button>
                  <button
                    type="button"
                    className={`fe-icon-btn pai-voice-toggle ${autoSpeak ? "on" : ""}`}
                    title={autoSpeak ? "Auto voice ON" : "Auto voice OFF"}
                    aria-label={autoSpeak ? "Mute auto voice" : "Enable auto voice"}
                    onClick={() => {
                      unlockVoiceEngine();
                      const next = !autoSpeak;
                      setAutoSpeak(next);
                      try {
                        localStorage.setItem("poumon_ai_autospeak", next ? "1" : "0");
                      } catch {
                        // ignore
                      }
                      if (!next) stopSpeaking();
                    }}
                  >
                    {autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>
                  <button
                    type="button"
                    className={`fe-icon-btn pai-reset-ico ${confirmReset ? "is-confirm" : ""}`}
                    title={confirmReset ? "Tap again to reset shift data" : "Reset shift data & chat"}
                    aria-label={confirmReset ? "Confirm reset" : "Reset"}
                    onClick={() => {
                      if (!confirmReset) {
                        setConfirmReset(true);
                        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
                        resetTimerRef.current = setTimeout(() => setConfirmReset(false), 3200);
                        return;
                      }
                      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
                      onResetShiftData();
                      setConfirmReset(false);
                      setMessages([]);
                    }}
                  >
                    <RotateCcw size={13} />
                  </button>
                  <button
                    type="button"
                    className="fe-icon-btn pai-close-ico"
                    aria-label="Close"
                    onClick={onClose}
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {/* Compact Hairline-Divided Shift Ticker */}
              <div className="fe-ticker">
                <div>
                  <span>Bills</span>
                  <strong>{analytics.billCount}</strong>
                </div>
                <div>
                  <span>Sales</span>
                  <strong>{fmtINR(analytics.totalIncome)}</strong>
                </div>
                <div>
                  <span>Profit</span>
                  <strong className="fe-sage">{fmtINR(analytics.netProfit)}</strong>
                </div>
                <div>
                  <span>GST</span>
                  <strong>{fmtINR(analytics.totalGst)}</strong>
                </div>
              </div>
            </header>

            {/* Editorial Segmented Tabs */}
            <nav className="fe-tabs">
              {TABS.map((t) => {
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`fe-tab ${isActive ? "active" : ""}`}
                    onClick={() => setActiveTab(t.id)}
                  >
                    <span>
                      {t.label}
                      {t.id === "alerts" && liveData.expiring.length > 0 && (
                        <em className="fe-tab-dot">{liveData.expiring.length}</em>
                      )}
                    </span>
                    {isActive && (
                      <motion.i
                        layoutId="feTabUnderline"
                        className="fe-tab-line"
                        transition={{ type: "spring", stiffness: 460, damping: 36 }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Body */}
            <div className="fe-body">
              <AnimatePresence mode="wait">
                {activeTab === "ask" && (
                  <motion.div
                    key="tab-ask"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="fe-ask-pane"
                  >
                    {messages.length === 0 ? (
                      <div className="fe-empty">
                        <div className="pai-hero">
                          <div className="pai-halo-wrap">
                            <span className="pai-halo-ring r1" />
                            <span className="pai-halo-ring r2" />
                            <motion.img
                              src="/images/poumon-logo.jpg"
                              alt=""
                              className="pai-hero-logo"
                              animate={{ scale: [1, 1.04, 1] }}
                              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                            />
                          </div>
                          <h4>Poumon AI</h4>
                          <p>Live answers for shift sales, GST slabs, stock alerts &amp; bills</p>
                        </div>
                        <div className="fe-cmd-list">
                          {QUICK_COMMANDS.map((cmd, idx) => (
                            <motion.button
                              key={cmd.code}
                              type="button"
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.05 + idx * 0.04, duration: 0.2 }}
                              whileTap={{ scale: 0.98 }}
                              className="fe-cmd-row"
                              onClick={() => sendMessage(cmd.query)}
                            >
                              <span className="fe-cmd-num">{cmd.code}</span>
                              <span className="fe-cmd-lbl">{cmd.label}</span>
                              <ArrowRight size={14} className="fe-cmd-arr" />
                            </motion.button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="fe-thread">
                        {messages.map((m) => (
                          <motion.div
                            key={m.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.18 }}
                            className={`fe-msg ${m.role}`}
                          >
                            {m.role === "user" ? (
                              <div className="fe-user-pill">
                                <span>{m.text}</span>
                                <small>{m.time}</small>
                              </div>
                            ) : (
                              <div className="pai-reply-wrap">
                                <img src="/images/poumon-logo-circle.png" alt="" className="pai-msg-avatar" />
                                <article className={`fe-card accent-${m.accent || "forest"} pai-reply-card`}>
                                <div className="fe-card-top">
                                  <div>
                                    {m.eyebrow && <span className="fe-eyebrow">{m.eyebrow}</span>}
                                    <h4>{m.title}</h4>
                                  </div>
                                  <div className="pai-top-right">
                                    <button
                                      type="button"
                                      className={`pai-speak-btn ${speakingId === m.id ? "speaking" : ""}`}
                                      title={speakingId === m.id ? "Stop voice" : "Listen (Female voice)"}
                                      aria-label={speakingId === m.id ? "Stop voice" : "Listen"}
                                      onClick={() =>
                                        speakMessage(
                                          m.id,
                                          m.speechText ||
                                            `${m.title ? m.title + ". " : ""}${m.text || ""}`,
                                          m.langFamily
                                        )
                                      }
                                    >
                                      {speakingId === m.id ? <Square size={10} /> : <Volume2 size={11} />}
                                    </button>
                                    <time>{m.time}</time>
                                  </div>
                                </div>
                                {m.meta && <p className="fe-card-meta">{m.meta}</p>}
                                {m.text && <p className="fe-card-text">{m.text}</p>}

                                {m.metrics && m.metrics.length > 0 && (
                                  <div
                                    className={`fe-mini-grid cols-${m.metrics.length === 3 ? "3" : "2"}`}
                                  >
                                    {m.metrics.map((mt, i) => (
                                      <div key={i} className="fe-mini-cell">
                                        <span>{mt.label}</span>
                                        <strong className={mt.tone ? `tone-${mt.tone}` : ""}>
                                          {mt.value}
                                        </strong>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {m.rows && m.rows.length > 0 && (
                                  <div className="fe-ledger">
                                    {m.rows.map((r, i) => (
                                      <div key={i} className="fe-ledger-row">
                                        <div className="fe-ledger-l">
                                          {r.img && (
                                            <img src={r.img} alt="" className="fe-thumb" loading="lazy" />
                                          )}
                                          <div className="fe-ledger-txt">
                                            <strong>{r.label}</strong>
                                            {r.sub && <span>{r.sub}</span>}
                                          </div>
                                        </div>
                                        <span className={`fe-ledger-v ${r.tone ? `tone-${r.tone}` : ""}`}>
                                          {r.value}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {m.totals && (
                                  <div className="fe-totals">
                                    {m.totals.map((t, i) => (
                                      <div key={i} className={`fe-total-row ${t.strong ? "is-strong" : ""}`}>
                                        <span>{t.label}</span>
                                        <strong>{t.value}</strong>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {m.actions && m.actions.length > 0 && (
                                  <div className="fe-card-actions">
                                    {m.actions.map((act, i) => (
                                      <button
                                        key={i}
                                        type="button"
                                        className={`fe-btn ${i === 0 ? "solid" : "ghost"}`}
                                        onClick={() => handleAction(act)}
                                      >
                                        {act.type === "addCart" && <Plus size={12} />}
                                        {act.type === "bill" && <Receipt size={12} />}
                                        <span>{act.label}</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </article>
                              </div>
                            )}
                          </motion.div>
                        ))}
                        {isTyping && (
                          <div className="pai-typing-row">
                            <img src="/images/poumon-logo.jpg" alt="Poumon AI" className="pai-msg-avatar" />
                            <div className="fe-typing pai-typing-pill">
                              <span />
                              <span />
                              <span />
                            </div>
                          </div>
                        )}
                        <div ref={listEndRef} />
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === "sales" && (
                  <motion.div
                    key="tab-sales"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="fe-pane-stack"
                  >
                    <article className="fe-card accent-forest">
                      <div className="fe-card-top">
                        <div>
                          <span className="fe-eyebrow">Shift Statement</span>
                          <h4>Revenue &amp; Margin</h4>
                        </div>
                        <span className="fe-tag-forest">{analytics.marginPct}% Margin</span>
                      </div>
                      <div className="fe-mini-grid cols-2">
                        <div className="fe-mini-cell">
                          <span>Gross Sales</span>
                          <strong className="tone-forest">{fmtINR(analytics.totalIncome)}</strong>
                        </div>
                        <div className="fe-mini-cell">
                          <span>Net Profit</span>
                          <strong className="tone-forest">{fmtINR(analytics.netProfit)}</strong>
                        </div>
                        <div className="fe-mini-cell">
                          <span>COGS / Cost</span>
                          <strong className="tone-terracotta">{fmtINR(analytics.totalCost)}</strong>
                        </div>
                        <div className="fe-mini-cell">
                          <span>GST Payable</span>
                          <strong>{fmtINR2(analytics.totalGst)}</strong>
                        </div>
                      </div>
                      <div className="fe-split-wrap">
                        <div className="fe-split-head">
                          <span>UPI {liveData.upiPct}% ({fmtINR(liveData.upi)})</span>
                          <span>Cash {100 - liveData.upiPct}% ({fmtINR(liveData.cash)})</span>
                        </div>
                        <div className="fe-split-bar">
                          <i style={{ width: `${liveData.upiPct}%` }} />
                        </div>
                      </div>
                    </article>

                    <article className="fe-card">
                      <div className="fe-card-top">
                        <div>
                          <span className="fe-eyebrow">Margin Leaders</span>
                          <h4>Top Profit Per Unit</h4>
                        </div>
                        <button
                          type="button"
                          className="fe-link"
                          onClick={() => {
                            onClose();
                            onNavigate("reports");
                          }}
                        >
                          Reports →
                        </button>
                      </div>
                      <div className="fe-ledger">
                        {liveData.topMargin.map((p) => (
                          <div key={p.id} className="fe-ledger-row">
                            <div className="fe-ledger-l">
                              <img src={p.image} alt="" className="fe-thumb" loading="lazy" />
                              <div className="fe-ledger-txt">
                                <strong>{p.name}</strong>
                                <span>Sell ₹{p.price} · Cost ₹{p.cost}</span>
                              </div>
                            </div>
                            <span className="fe-ledger-v tone-forest">+₹{p.price - p.cost}</span>
                          </div>
                        ))}
                      </div>
                    </article>
                  </motion.div>
                )}

                {activeTab === "alerts" && (
                  <motion.div
                    key="tab-alerts"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="fe-pane-stack"
                  >
                    <article className="fe-card accent-terracotta">
                      <div className="fe-card-top">
                        <div>
                          <span className="fe-eyebrow">Expiry Audit · 45 Days</span>
                          <h4>{liveData.expiring.length} Items Flagged</h4>
                        </div>
                        <span className="fe-tag-terracotta">Risk {fmtINR(liveData.expiryRisk)}</span>
                      </div>
                      <div className="fe-ledger">
                        {liveData.expiring.map((p) => (
                          <div key={p.id} className="fe-ledger-row">
                            <div className="fe-ledger-l">
                              <img src={p.image} alt="" className="fe-thumb" loading="lazy" />
                              <div className="fe-ledger-txt">
                                <strong>{p.name}</strong>
                                <span>{p.expiry} · {p.stock} pcs</span>
                              </div>
                            </div>
                            <span
                              className={`fe-ledger-v ${p.days <= 5 ? "tone-oxblood" : p.days <= 14 ? "tone-terracotta" : "tone-forest"}`}
                            >
                              {p.days <= 0 ? "Expired" : `${p.days}d left`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </article>

                    <article className="fe-card accent-oxblood">
                      <div className="fe-card-top">
                        <div>
                          <span className="fe-eyebrow">Reorder Threshold ≤ 20</span>
                          <h4>{liveData.lowStock.length} Low Stock SKUs</h4>
                        </div>
                        <button
                          type="button"
                          className="fe-link"
                          onClick={() => {
                            onClose();
                            onNavigate("categories");
                          }}
                        >
                          Inventory →
                        </button>
                      </div>
                      <div className="fe-ledger">
                        {liveData.lowStock.map((p) => (
                          <div key={p.id} className="fe-ledger-row">
                            <div className="fe-ledger-l">
                              <img src={p.image} alt="" className="fe-thumb" loading="lazy" />
                              <div className="fe-ledger-txt">
                                <strong>{p.name}</strong>
                                <span>{p.sku}</span>
                              </div>
                            </div>
                            <span className={`fe-ledger-v ${(p.stock ?? 0) <= 15 ? "tone-oxblood" : "tone-terracotta"}`}>
                              {p.stock} pcs
                            </span>
                          </div>
                        ))}
                      </div>
                    </article>
                  </motion.div>
                )}

                {activeTab === "bills" && (
                  <motion.div
                    key="tab-bills"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="fe-pane-stack"
                  >
                    <article className="fe-card accent-forest">
                      <div className="fe-mini-grid cols-3" style={{ marginBottom: 0 }}>
                        <div className="fe-mini-cell">
                          <span>Walk-In</span>
                          <strong>{bills.length}</strong>
                        </div>
                        <div className="fe-mini-cell">
                          <span>Online</span>
                          <strong>{onlineBills.length}</strong>
                        </div>
                        <div className="fe-mini-cell">
                          <span>Stock-In</span>
                          <strong>{stockInBills.length}</strong>
                        </div>
                      </div>
                    </article>

                    <article className="fe-card">
                      <div className="fe-card-top">
                        <div>
                          <span className="fe-eyebrow">Tap to Edit &amp; Print</span>
                          <h4>Walk-In Invoices</h4>
                        </div>
                        <button
                          type="button"
                          className="fe-link"
                          onClick={() => {
                            onClose();
                            onNavigate("bills");
                          }}
                        >
                          All Bills →
                        </button>
                      </div>
                      <div className="fe-ledger">
                        {bills.map((b) => (
                          <button
                            key={b.billNo}
                            type="button"
                            className="fe-ledger-row is-btn"
                            onClick={() => {
                              onClose();
                              if (onOpenBill) onOpenBill(b);
                            }}
                          >
                            <div className="fe-ledger-l">
                              {b.items?.[0] && (
                                <img
                                  src={findProductImage(products, b.items[0].id) || "/images/milk.jpg"}
                                  alt=""
                                  className="fe-thumb"
                                  loading="lazy"
                                />
                              )}
                              <div className="fe-ledger-txt">
                                <strong>{b.billNo} · {b.customer}</strong>
                                <span>{b.date} · {(b.items || []).length} items · {b.paymentMode}</span>
                              </div>
                            </div>
                            <span className="fe-ledger-v tone-forest">
                              {fmtINR2(b.grandTotal)} →
                            </span>
                          </button>
                        ))}
                      </div>
                    </article>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Prompt Input (always reachable — switches cleanly to Ask on submit) */}
            <form
              className="fe-input-bar"
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
            >
              <button
                type="button"
                className="pai-mic-btn"
                title="Start Live Voice Conversation"
                aria-label="Start Live Voice Conversation"
                onClick={openLiveMode}
              >
                <Mic size={15} strokeWidth={2.2} />
              </button>
              <input
                type="text"
                placeholder="Ask sales, GST, stock, PM-2026-0104, milk..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                className="fe-send-btn"
                disabled={!input.trim()}
                aria-label="Send query"
              >
                <ArrowUp size={16} strokeWidth={2.4} />
              </button>
            </form>
          </motion.div>

          {/* Full-Screen Mobile Live Conversational Voice Mode (Viewport-Fixed, Safe-Area Aware) */}
          <AnimatePresence>
            {liveOpen && (
              <motion.div
                className="pai-live-overlay pai-live-fullscreen"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Single-line Mobile Top Bar */}
                <div className="pai-live-head">
                  <div className="pai-live-brand">
                    <span className="pai-live-dot" />
                    <strong>Poumon AI Live</strong>
                    <span className="pai-live-voice-tag">{liveVoiceName}</span>
                  </div>
                  <div className="pai-live-head-btns">
                    <button
                      type="button"
                      className={`pai-live-x pai-test-spk ${speakerTesting ? "on" : ""}`}
                      title="Test phone speaker"
                      aria-label="Test speaker"
                      onClick={handleTestSpeaker}
                    >
                      <Volume2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="pai-live-x"
                      aria-label="Close live voice"
                      onClick={closeLiveMode}
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {volumeMutedWarn && (
                  <div className="pai-vol-warn">
                    <VolumeX size={13} />
                    <span>Phone media volume is 0 — press Volume Up to hear speaker</span>
                  </div>
                )}

                {/* Compact Language & Tone Bars */}
                <div className="pai-live-meta-bars">
                  <div className="pai-live-lang-pills" role="radiogroup" aria-label="Voice language">
                    {[
                      { id: "auto", lbl: "Auto" },
                      { id: "en", lbl: "EN" },
                      { id: "bn", lbl: "বাংলা" },
                      { id: "hi", lbl: "हिन्दी" }
                    ].map((lg) => (
                      <button
                        key={lg.id}
                        type="button"
                        role="radio"
                        aria-checked={liveLang === lg.id}
                        className={liveLang === lg.id ? "active" : ""}
                        onClick={() => {
                          unlockVoiceEngine();
                          setLiveLang(lg.id);
                          liveLangRef.current = lg.id;
                          try {
                            localStorage.setItem("poumon_ai_live_lang", lg.id);
                          } catch {
                            // ignore
                          }
                          const nextV = detectVoxoraVoice("", lg.id);
                          setLiveVoiceName(nextV.label);
                          if (livePhase === "listening") startLiveListening();
                        }}
                      >
                        {lg.lbl}
                      </button>
                    ))}
                  </div>

                  <div className="pai-live-tones" role="radiogroup" aria-label="Voice tone">
                    {[
                      { id: "warm", lbl: "Warm" },
                      { id: "calm", lbl: "Calm" },
                      { id: "cheerful", lbl: "Cheerful" },
                      { id: "professional", lbl: "Pro" }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={liveTone === t.id}
                        className={liveTone === t.id ? "active" : ""}
                        onClick={() => {
                          setLiveTone(t.id);
                          liveToneRef.current = t.id;
                          try {
                            localStorage.setItem("poumon_ai_tone", t.id);
                          } catch {
                            // ignore
                          }
                        }}
                      >
                        {t.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Center Animated Orb Stage & Live Transcript */}
                <div className="pai-live-stage">
                  <button
                    type="button"
                    className={`pai-live-orb phase-${livePhase}`}
                    onClick={() => {
                      unlockVoiceEngine();
                      handleOrbTap();
                    }}
                    aria-label={livePhase === "speaking" ? "Interrupt AI" : "Tap to speak"}
                  >
                    <span className="pai-orb-ring r1" />
                    <span className="pai-orb-ring r2" />
                    <span
                      className="pai-orb-core"
                      style={
                        livePhase === "listening" && micLevel > 0.05
                          ? { transform: `scale(${(1 + micLevel * 0.16).toFixed(3)})` }
                          : undefined
                      }
                    >
                      {livePhase === "speaking" ? (
                        <span className="pai-eq">
                          <i /><i /><i /><i /><i />
                        </span>
                      ) : livePhase === "thinking" ? (
                        <span className="pai-orb-spin" />
                      ) : (
                        <img src="/images/poumon-logo-circle.png" alt="" />
                      )}
                    </span>
                  </button>

                  <div className="pai-live-status">
                    <strong>
                      {livePhase === "listening"
                        ? waitingMore
                          ? "Take your time..."
                          : "Listening..."
                        : livePhase === "thinking"
                          ? "Thinking..."
                          : livePhase === "speaking"
                            ? `Speaking · ${liveVoiceName}`
                            : livePhase === "error"
                              ? "Voice paused"
                              : "Tap orb to speak"}
                    </strong>
                    <span>
                      {livePhase === "speaking"
                        ? "Tap orb anytime to interrupt"
                        : livePhase === "listening"
                          ? waitingMore
                            ? "I'm waiting — finish your sentence naturally"
                            : "Say \"wait\" anytime if you need a pause"
                          : "Natural hands-free conversation"}
                    </span>
                  </div>

                  <div className="pai-live-captions">
                    {liveError ? (
                      <p className="pai-cap-err">{liveError}</p>
                    ) : (
                      <>
                        {liveUserText && (
                          <div className="pai-cap-bubble user">
                            <span>You</span>
                            <p>{liveUserText}</p>
                          </div>
                        )}
                        {liveAiText && (
                          <div className="pai-cap-bubble ai">
                            <span>Poumon AI</span>
                            <p>{liveAiText}</p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Quick Type Fallback for Noisy Shops or WebViews Without Mic */}
                <div className="pai-live-bottom-area">
                  <form
                    className="pai-live-quick-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const txt = liveQuickText.trim();
                      if (!txt) return;
                      unlockVoiceEngine();
                      setLiveQuickText("");
                      handleLiveTurn(txt);
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Or type to talk live..."
                      value={liveQuickText}
                      onChange={(e) => setLiveQuickText(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={!liveQuickText.trim()}
                      aria-label="Send live prompt"
                    >
                      <ArrowUp size={15} strokeWidth={2.5} />
                    </button>
                  </form>

                  <div className="pai-live-controls">
                    <button
                      type="button"
                      className={`pai-ctrl-round ${micMuted ? "muted" : ""}`}
                      aria-label={micMuted ? "Unmute mic" : "Mute mic"}
                      onClick={() => {
                        const next = !micMuted;
                        setMicMuted(next);
                        micMutedRef.current = next;
                        if (next) {
                          stopRecognition();
                          if (livePhase === "listening") setLivePhase("idle");
                        } else if (livePhase !== "speaking") {
                          unlockVoiceEngine();
                          startLiveListening();
                        }
                      }}
                    >
                      {micMuted ? <MicOff size={20} /> : <Mic size={20} />}
                    </button>
                    <button
                      type="button"
                      className={`pai-ctrl-talk ${livePhase === "listening" ? "is-listening" : livePhase === "speaking" ? "is-speaking" : ""}`}
                      onClick={() => {
                        unlockVoiceEngine();
                        handleOrbTap();
                      }}
                    >
                      {livePhase === "speaking" ? (
                        <Square size={16} />
                      ) : livePhase === "listening" ? (
                        <AudioLines size={18} />
                      ) : (
                        <Mic size={18} />
                      )}
                      <span>
                        {livePhase === "speaking"
                          ? "Interrupt"
                          : livePhase === "listening"
                            ? "Send Now"
                            : "Speak"}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="pai-ctrl-round end"
                      aria-label="End live voice"
                      onClick={closeLiveMode}
                    >
                      <PhoneOff size={20} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
