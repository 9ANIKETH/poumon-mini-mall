import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Mic,
  ChevronDown,
  Wallet,
  User,
  Home,
  ShoppingBag,
  ShoppingCart,
  LayoutGrid,
  Printer,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Receipt,
  Sparkles,
  Snowflake,
  Headphones,
  ShoppingBasket,
  X,
  Plus,
  Check,
  CheckCircle2,
  Download,
  RotateCcw,
  Trash2,
  List,
  Table2,
  PackagePlus,
  Tag,
  Menu,
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudFog,
  Upload,
  Loader2,
  Image as ImageIcon
} from "lucide-react";
import {
  TOP_TABS,
  BESTSELLER_CARDS,
  INITIAL_PRODUCTS,
  INITIAL_BILLS,
  INITIAL_STOCK_IN_BILLS,
  INITIAL_ONLINE_BILLS
} from "./data/mallData";
import ReportsDashboard, { DEFAULT_REPORT_SECTIONS } from "./components/ReportsDashboard";
import BillsHub, { DEFAULT_BILLS_RAIL } from "./components/BillsHub";
import StaffChatbotModal from "./components/StaffChatbotModal";
import SettingsSidebar, { DEFAULT_SETTINGS } from "./components/SettingsSidebar";
import ThermalReceipt from "./components/ThermalReceipt";
import DownloadMenuButton from "./components/DataTransferBar";
import WelcomeSplash from "./components/WelcomeSplash";
import {
  downloadDataset,
  parseUploadedFileContent,
  normalizeImportedProduct,
  normalizeImportedBill
} from "./utils/dataFormats";
import { saveTextExport, printCurrentView } from "./utils/mobileExport";
import { getConnectedPosDevice, printViaConnectedPos } from "./utils/escPosPrinter";
import {
  matchLocalProductImage,
  fetchAutoProductImage,
  fetchAutoProductImageCandidates,
  lookupProductByBarcode,
  lookupBarcodeFromWeb,
  generateSmartSkuFromName,
  resizeImageFileToDataUrl
} from "./utils/productImageFinder";
import {
  loadAllFromSqlite,
  queueSqliteSync,
  subscribeSqliteStatus,
  triggerSqliteFileBackup
} from "./utils/sqliteClient";
import "./App.css";

const TAB_ICONS = {
  all: "/icons/tab-all-pro.png",
  christmas: "/icons/tab-christmas-pro.png",
  winter: "/icons/tab-winter-pro.png",
  electronics: "/icons/tab-electronics-pro.png",
  beauty: "/icons/tab-beauty-pro.png"
};

const LEGACY_TAB_SVG_MAP = {
  "/icons/all.svg": TAB_ICONS.all,
  "/icons/christmas.svg": TAB_ICONS.christmas,
  "/icons/winter.svg": TAB_ICONS.winter,
  "/icons/electronics.svg": TAB_ICONS.electronics,
  "/icons/beauty.svg": TAB_ICONS.beauty
};

const SEASONAL_BANNERS = [
  { id: "christmas", title: "Christmas Specials", sub: "Plum cakes & Ferrero • 15% Off", bg: "linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)", accent: "#b91c1c", imgs: ["/images/chocolate.jpg", "/images/cookies.jpg"] },
  { id: "winter", title: "Winter Essentials", sub: "Nescafe & Happilo • ₹35 Off", bg: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)", accent: "#1d4ed8", imgs: ["/images/coffee.jpg", "/images/almonds.jpg"] },
  { id: "electronics", title: "Electronics Hub", sub: "boAt & Mi deals • ₹200 Off", bg: "linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)", accent: "#6d28d9", imgs: ["/images/energy.jpg", "/images/water.jpg"] },
  { id: "beauty", title: "Beauty & Care", sub: "Mamaearth & Wow • 10% Off", bg: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)", accent: "#047857", imgs: ["/images/milk.jpg", "/images/avocado.jpg"] }
];

const COMPANY_OFFERS = [
  { id: "off-plum", company: "Britannia", tab: "christmas", sku: "PM-701", title: "Plum Cake Festive Deal", badge: "15% OFF", discType: "pct", discVal: 15, offerPrice: 254, img: "/images/cookies.jpg", tone: "red" },
  { id: "off-ferrero", company: "Ferrero Rocher", tab: "christmas", sku: "PM-702", title: "Christmas Gift Pack", badge: "₹60 OFF", discType: "flat", discVal: 60, offerPrice: 439, img: "/images/chocolate.jpg", tone: "red" },
  { id: "off-nescafe", company: "Nescafe", tab: "winter", sku: "PM-801", title: "Winter Coffee Saver", badge: "₹35 OFF", discType: "flat", discVal: 35, offerPrice: 205, img: "/images/coffee.jpg", tone: "blue" },
  { id: "off-happilo", company: "Happilo", tab: "winter", sku: "PM-802", title: "Roasted Winter Almonds", badge: "12% OFF", discType: "pct", discVal: 12, offerPrice: 263, img: "/images/almonds.jpg", tone: "blue" },
  { id: "off-boat", company: "boAt Audio", tab: "electronics", sku: "PM-901", title: "Wireless Earbuds Pro", badge: "₹200 OFF", discType: "flat", discVal: 200, offerPrice: 1099, img: "/images/energy.jpg", tone: "violet" },
  { id: "off-mi", company: "Mi Xiaomi", tab: "electronics", sku: "PM-902", title: "Fast USB-C Power Bank", badge: "15% OFF", discType: "pct", discVal: 15, offerPrice: 849, img: "/images/water.jpg", tone: "violet" },
  { id: "off-mama", company: "Mamaearth", tab: "beauty", sku: "PM-951", title: "Hydrating Face Wash", badge: "10% OFF", discType: "pct", discVal: 10, offerPrice: 179, img: "/images/milk.jpg", tone: "green" },
  { id: "off-wow", company: "Wow Skin", tab: "beauty", sku: "PM-952", title: "Aloe Vera Skin Gel", badge: "₹25 OFF", discType: "flat", discVal: 25, offerPrice: 124, img: "/images/avocado.jpg", tone: "green" },
  { id: "off-amul", company: "Amul", tab: "all", sku: "PM-104", title: "Amul Salted Butter", badge: "₹10 OFF", discType: "flat", discVal: 10, offerPrice: 48, img: "/images/butter.jpg", tone: "amber" },
  { id: "off-itc", company: "ITC Aashirvaad", tab: "all", sku: "PM-501", title: "Chakki Atta 5 kg", badge: "5% OFF", discType: "pct", discVal: 5, offerPrice: 233, img: "/images/atta.jpg", tone: "amber" }
];

function addMonthsIso(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeBatches(prod) {
  if (Array.isArray(prod.batches) && prod.batches.length > 0) {
    return prod.batches
      .filter((b) => Number(b.qty) > 0)
      .sort((a, b) => String(a.expiry || "9999-12-31").localeCompare(String(b.expiry || "9999-12-31")));
  }
  const qty = Number(prod.stock) || 0;
  return qty > 0 ? [{ id: `b-${prod.id}-init`, qty, expiry: prod.expiry || "N/A" }] : [];
}

function addBatchToProduct(prod, addQty, expiryDate, overrides = {}) {
  const cleanExp = expiryDate || "N/A";
  const existing = normalizeBatches(prod).map((b) => ({ ...b }));
  const sameDateIdx = existing.findIndex((b) => b.expiry === cleanExp);
  if (sameDateIdx >= 0) {
    existing[sameDateIdx].qty = Number(existing[sameDateIdx].qty) + Number(addQty);
  } else {
    existing.push({ id: `b-${Date.now()}-${Math.floor(Math.random() * 999)}`, qty: Number(addQty), expiry: cleanExp });
  }
  existing.sort((a, b) => String(a.expiry || "9999-12-31").localeCompare(String(b.expiry || "9999-12-31")));
  const totalStock = existing.reduce((s, b) => s + Number(b.qty), 0);
  const earliestExpiry = existing[0]?.expiry || cleanExp;
  return {
    ...prod,
    ...overrides,
    batches: existing,
    stock: totalStock,
    expiry: earliestExpiry
  };
}

function deductFefoBatches(prod, soldQty) {
  let rem = Math.max(0, Number(soldQty) || 0);
  if (rem === 0) return prod;
  const next = normalizeBatches(prod).map((b) => ({ ...b }));
  for (let i = 0; i < next.length && rem > 0; i++) {
    const take = Math.min(next[i].qty, rem);
    next[i].qty -= take;
    rem -= take;
  }
  const kept = next.filter((b) => b.qty > 0);
  const totalStock = kept.reduce((s, b) => s + b.qty, 0);
  return {
    ...prod,
    batches: kept,
    stock: totalStock,
    expiry: kept[0]?.expiry || "N/A"
  };
}

const SEARCH_HINTS = ['"Nescafe"', '"offer"', '"boAt"', '"Christmas"', '"milk"'];

const DEFAULT_HOME_SECTIONS = [
  { id: "seasonal", label: "Seasonal Banners", visible: true },
  { id: "offers", label: "Store & Offer Suggestions", visible: true },
  { id: "bestsellers", label: "Bestsellers", visible: true },
  { id: "quick_billing", label: "Quick Billing Items", visible: true }
];

const BARCODE_DB = {
  "8901058001129": { name: "Maggi 2-Minute Noodles", price: 56, cost: 45, unit: "280 g", gst: 12, group: "snacks", image: "/images/chips.jpg" },
  "8901491101837": { name: "Lay's Classic Salted", price: 20, cost: 15, unit: "50 g", gst: 12, group: "snacks", image: "/images/chips.jpg" },
  "8901262010016": { name: "Amul Butter 100g", price: 58, cost: 48, unit: "100 g", gst: 12, group: "dairy", image: "/images/butter.jpg" }
};

export default function App() {
  const [products, setProducts] = useState(() => {
    const saved = localStorage.getItem("poumon_products");
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });
  const [bills, setBills] = useState(() => {
    const saved = localStorage.getItem("poumon_bills");
    const parsed = saved ? JSON.parse(saved) : INITIAL_BILLS;
    return parsed.map((b) => {
      if (!Array.isArray(b.items) || b.items.length === 0) return b;
      const subtotal = b.items.reduce((s, it) => s + it.price * it.qty, 0);
      const costTotal = b.items.reduce((s, it) => s + (it.cost ?? Math.round(it.price * 0.78)) * it.qty, 0);
      const discFactor =
        b.discountMode === "flat" && b.discountAmount != null && subtotal > 0
          ? Math.max(0, 1 - Math.min(subtotal, b.discountAmount) / subtotal)
          : 1 - (b.discountPercent || 0) / 100;
      const discountedSub = Math.max(0, subtotal * discFactor);
      const gstTotal =
        Math.round(
          b.items.reduce((s, it) => s + ((it.price * it.qty * (it.gst || 0)) / 100) * discFactor, 0) * 100
        ) / 100;
      const grandTotal = Math.round((discountedSub + gstTotal) * 100) / 100;
      return { ...b, subtotal, costTotal, gstTotal, grandTotal };
    });
  });

  const [stockInBills, setStockInBills] = useState(() => {
    const saved = localStorage.getItem("poumon_stockin_bills");
    return saved ? JSON.parse(saved) : INITIAL_STOCK_IN_BILLS;
  });
  const [onlineBills, setOnlineBills] = useState(() => {
    const saved = localStorage.getItem("poumon_online_bills");
    return saved ? JSON.parse(saved) : INITIAL_ONLINE_BILLS;
  });
  const [customOffers, setCustomOffers] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_custom_offers");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_settings");
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_categories");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : BESTSELLER_CARDS;
    } catch {
      return BESTSELLER_CARDS;
    }
  });
  const [homeTabs, setHomeTabs] = useState(() => {
    const defaults = TOP_TABS.map((t) => ({ ...t, icon: TAB_ICONS[t.id] || TAB_ICONS.all }));
    try {
      const saved = localStorage.getItem("poumon_top_tabs");
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const upgraded = parsed.map((t) => ({
          ...t,
          icon: LEGACY_TAB_SVG_MAP[t.icon] || TAB_ICONS[t.id] || t.icon || TAB_ICONS.all
        }));
        return upgraded.some((t) => t.id === "all") ? upgraded : [defaults[0], ...upgraded];
      }
      return defaults;
    } catch {
      return defaults;
    }
  });
  const [billsRailCfg, setBillsRailCfg] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_bills_tabs_cfg");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BILLS_RAIL;
    } catch {
      return DEFAULT_BILLS_RAIL;
    }
  });
  const [reportSectionsCfg, setReportSectionsCfg] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_report_sections_cfg");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_REPORT_SECTIONS;
    } catch {
      return DEFAULT_REPORT_SECTIONS;
    }
  });
  const [homeSectionsCfg, setHomeSectionsCfg] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_home_sections_cfg");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_HOME_SECTIONS;
    } catch {
      return DEFAULT_HOME_SECTIONS;
    }
  });
  const homeSecOn = (id) => {
    const found = homeSectionsCfg.find((s) => s.id === id);
    return found ? found.visible !== false : false;
  };
  const homeSecLabel = (id, fallback) => {
    const found = homeSectionsCfg.find((s) => s.id === id);
    return found?.label?.trim() || fallback;
  };
  const [showSettingsSidebar, setShowSettingsSidebar] = useState(false);
  const [weather, setWeather] = useState({
    temp: null,
    code: 0,
    humidity: null,
    updatedAt: null
  });
  const [activeTab, setActiveTab] = useState("all");
  const [activeNav, setActiveNav] = useState("home");
  const [pageSearches, setPageSearches] = useState({
    home: "",
    categories: "",
    bills: "",
    print: "",
    reports: ""
  });
  const [searchFocused, setSearchFocused] = useState(false);
  const [invLetter, setInvLetter] = useState("ALL");
  const [billLetter, setBillLetter] = useState("ALL");
  const searchWrapRef = React.useRef(null);
  const [reportFocus, setReportFocus] = useState(null);
  const search = pageSearches[activeNav] || "";
  const setSearch = (val) =>
    setPageSearches((prev) => ({ ...prev, [activeNav]: val }));
  const [hintIdx, setHintIdx] = useState(0);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [homeSort, setHomeSort] = useState("default");
  const [cart, setCart] = useState({});

  // Billing form states
  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountMode, setDiscountMode] = useState("pct");
  const [flatDiscount, setFlatDiscount] = useState("");
  const [inlineScanCode, setInlineScanCode] = useState("");
  const [editingBill, setEditingBill] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [cartCleared, setCartCleared] = useState(false);

  // Modals & Toast
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [barsVisible, setBarsVisible] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [showOfferBuilder, setShowOfferBuilder] = useState(false);
  const [offerDraft, setOfferDraft] = useState({
    sku: "PM-901",
    label: "",
    discType: "pct",
    discVal: "10"
  });
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scannerTarget, setScannerTarget] = useState("product");
  const [manualBarcode, setManualBarcode] = useState("");
  const [scannerStatus, setScannerStatus] = useState("Point camera at barcode or use USB scanner");
  const videoRef = React.useRef(null);
  const [inventoryFilter, setInventoryFilter] = useState("all");
  const [inventoryView, setInventoryView] = useState("list");
  const [inventoryDept, setInventoryDept] = useState("all");
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState(null);

  const handleDeleteProduct = (prodId) => {
    if (confirmDeleteProdId !== prodId) {
      setConfirmDeleteProdId(prodId);
      setTimeout(() => {
        setConfirmDeleteProdId((cur) => (cur === prodId ? null : cur));
      }, 3000);
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== prodId));
    setCart((prev) => {
      if (!prev[prodId]) return prev;
      const next = { ...prev };
      delete next[prodId];
      return next;
    });
    setConfirmDeleteProdId(null);
  };

  const [confirmDeleteBillNo, setConfirmDeleteBillNo] = useState(null);
  const [confirmClearAllBills, setConfirmClearAllBills] = useState(false);

  const handleDeleteBill = (billNo) => {
    if (confirmDeleteBillNo !== billNo) {
      setConfirmDeleteBillNo(billNo);
      setTimeout(() => {
        setConfirmDeleteBillNo((cur) => (cur === billNo ? null : cur));
      }, 3000);
      return;
    }
    setBills((prev) => prev.filter((x) => x.billNo !== billNo));
    if (editingBill?.billNo === billNo) setEditingBill(null);
    if (activeReceipt?.billNo === billNo) {
      setActiveReceipt(null);
      if (cartSummary.itemCount === 0) setCartCleared(true);
    }
    setConfirmDeleteBillNo(null);
  };

  const handleClearAllRecentBills = () => {
    if (!confirmClearAllBills) {
      setConfirmClearAllBills(true);
      setTimeout(() => setConfirmClearAllBills(false), 3000);
      return;
    }
    setBills([]);
    setEditingBill(null);
    setActiveReceipt(null);
    if (cartSummary.itemCount === 0) setCartCleared(true);
    setConfirmClearAllBills(false);
    setConfirmDeleteBillNo(null);
  };
  const [newItem, setNewItem] = useState({ name: "", sku: "", unit: "1 pc", price: "", cost: "", stock: 25, expiry: "2027-06-30", gst: 5, group: "snacks", image: "" });
  const [imgLookupLoading, setImgLookupLoading] = useState(false);
  const [imgCandidates, setImgCandidates] = useState([]);
  const [imgSourceLabel, setImgSourceLabel] = useState("");
  const imgFileInputRef = React.useRef(null);
  const imgIsManualRef = React.useRef(false);
  const skuIsManualRef = React.useRef(false);
  const nameIsManualRef = React.useRef(false);
  const sqliteReadyRef = React.useRef(false);
  const [sqliteStatus, setSqliteStatus] = useState({ online: false, file: "data/poumon.db", counts: null });

  // Subscribe to live SQLite status + hydrate / auto-migrate entire database on boot
  useEffect(() => {
    const unsub = subscribeSqliteStatus((st) => {
      setSqliteStatus((prev) => ({
        online: Boolean(st.online),
        file: st.file || prev.file,
        counts: st.counts || prev.counts
      }));
    });

    let alive = true;
    loadAllFromSqlite().then((data) => {
      if (!alive) return;
      if (data && data.ok) {
        const c = data.counts || {};
        const hasRecords = (c.products || 0) > 0 || (c.walkin || 0) > 0 || (c.categories || 0) > 0 || (c.kv || 0) > 0;
        if (hasRecords) {
          if (Array.isArray(data.products) && data.products.length > 0) setProducts(data.products);
          if (Array.isArray(data.bills)) setBills(data.bills);
          if (Array.isArray(data.stockInBills)) setStockInBills(data.stockInBills);
          if (Array.isArray(data.onlineBills)) setOnlineBills(data.onlineBills);
          if (Array.isArray(data.categories) && data.categories.length > 0) setCategories(data.categories);
          const kv = data.kv || {};
          if (kv.settings && typeof kv.settings === "object") setSettings((prev) => ({ ...prev, ...kv.settings }));
          if (Array.isArray(kv.homeTabs) && kv.homeTabs.length > 0) setHomeTabs(kv.homeTabs);
          if (Array.isArray(kv.customOffers)) setCustomOffers(kv.customOffers);
          if (Array.isArray(kv.billsRailCfg) && kv.billsRailCfg.length > 0) setBillsRailCfg(kv.billsRailCfg);
          if (Array.isArray(kv.reportSectionsCfg) && kv.reportSectionsCfg.length > 0) setReportSectionsCfg(kv.reportSectionsCfg);
          if (Array.isArray(kv.homeSectionsCfg) && kv.homeSectionsCfg.length > 0) setHomeSectionsCfg(kv.homeSectionsCfg);
          if (Array.isArray(kv.customPlatforms)) localStorage.setItem("poumon_custom_platforms", JSON.stringify(kv.customPlatforms));
          if (Array.isArray(kv.shortcuts)) localStorage.setItem("poumon_shortcuts", JSON.stringify(kv.shortcuts));
          if (kv.backupEmail) localStorage.setItem("poumon_backup_email", String(kv.backupEmail));
          if (kv.autoBackupFreq) localStorage.setItem("poumon_auto_backup_freq", String(kv.autoBackupFreq));
          if (kv.lastBackupAt) localStorage.setItem("poumon_last_backup_at", String(kv.lastBackupAt));
        } else {
          // Brand-new SQLite DB — auto-migrate all existing local data into data/poumon.db
          let customPlatforms = [];
          let shortcuts = [];
          try { customPlatforms = JSON.parse(localStorage.getItem("poumon_custom_platforms") || "[]"); } catch { customPlatforms = []; }
          try { shortcuts = JSON.parse(localStorage.getItem("poumon_shortcuts") || "[]"); } catch { shortcuts = []; }
          queueSqliteSync(
            {
              products,
              bills,
              stockInBills,
              onlineBills,
              categories,
              kv: {
                settings,
                homeTabs,
                customOffers,
                billsRailCfg,
                reportSectionsCfg,
                homeSectionsCfg,
                customPlatforms,
                shortcuts,
                backupEmail: localStorage.getItem("poumon_backup_email") || "",
                autoBackupFreq: localStorage.getItem("poumon_auto_backup_freq") || "Daily",
                lastBackupAt: localStorage.getItem("poumon_last_backup_at") || ""
              }
            },
            true
          );
        }
      }
      sqliteReadyRef.current = true;
    });

    return () => {
      alive = false;
      unsub();
    };
  }, []);

  // Two-way Name <-> Barcode/SKU live auto-fill inside Add New Mall Item modal
  useEffect(() => {
    if (!showAddItemModal) {
      skuIsManualRef.current = false;
      nameIsManualRef.current = false;
      return;
    }
    const cleanName = newItem.name.trim();
    const cleanSku = newItem.sku.trim();
    const digits = cleanSku.replace(/\D/g, "");

    let cancelled = false;
    const timer = setTimeout(async () => {
      // 1. Name -> Auto Barcode/SKU (when user didn't type SKU manually)
      if (!skuIsManualRef.current && cleanName.length >= 3) {
        const q = cleanName.toLowerCase();
        const localProd = products.find((p) => p.name.toLowerCase().includes(q));
        if (localProd?.sku) {
          if (!cancelled) setNewItem((prev) => ({ ...prev, sku: localProd.sku }));
          return;
        }
        const dbEntry = Object.entries(BARCODE_DB).find(([, v]) =>
          v.name.toLowerCase().includes(q)
        );
        if (dbEntry) {
          if (!cancelled) setNewItem((prev) => ({ ...prev, sku: dbEntry[0] }));
          return;
        }
        // Instant smart SKU first, then upgrade to real EAN barcode if Open Food Facts finds one
        const instantSku = generateSmartSkuFromName(cleanName);
        if (!cancelled) setNewItem((prev) => ({ ...prev, sku: instantSku }));
        const webCode = await lookupBarcodeFromWeb(cleanName);
        if (!cancelled && !skuIsManualRef.current && webCode) {
          setNewItem((prev) => ({ ...prev, sku: webCode }));
        }
        return;
      }

      // 2. Barcode/SKU -> Auto Item Name (when user didn't type Name manually)
      if (!nameIsManualRef.current && cleanSku.length >= 4) {
        const localProd = products.find(
          (p) => p.sku.toLowerCase() === cleanSku.toLowerCase()
        );
        if (localProd) {
          if (!cancelled) {
            setNewItem((prev) => ({
              ...prev,
              name: localProd.name,
              unit: localProd.unit || prev.unit,
              price: prev.price || String(localProd.price),
              cost: prev.cost || String(localProd.cost || ""),
              gst: localProd.gst ?? prev.gst,
              group: localProd.group || prev.group
            }));
          }
          return;
        }
        const dbMatch = BARCODE_DB[cleanSku];
        if (dbMatch) {
          if (!cancelled) {
            setNewItem((prev) => ({
              ...prev,
              name: dbMatch.name,
              unit: dbMatch.unit || prev.unit,
              price: prev.price || String(dbMatch.price),
              cost: prev.cost || String(dbMatch.cost || ""),
              gst: dbMatch.gst ?? prev.gst,
              group: dbMatch.group || prev.group
            }));
          }
          return;
        }
        if (digits.length >= 8) {
          const webProd = await lookupProductByBarcode(digits);
          if (!cancelled && !nameIsManualRef.current && webProd?.name) {
            setNewItem((prev) => ({
              ...prev,
              name: webProd.name,
              unit: webProd.unit || prev.unit
            }));
          }
        }
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showAddItemModal, newItem.name, newItem.sku, products]);

  // Live debounced auto photo lookup while typing Item Name or Barcode in Add Item modal
  useEffect(() => {
    if (!showAddItemModal || imgIsManualRef.current) return;
    const cleanName = newItem.name.trim();
    const digits = String(newItem.sku || "").replace(/\D/g, "");
    if (cleanName.length < 3 && digits.length < 8) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setImgLookupLoading(true);
      setImgSourceLabel("Searching...");
      try {
        const res = await fetchAutoProductImageCandidates(cleanName, newItem.sku, newItem.group, categories, 5);
        if (!cancelled && res?.candidates?.length) {
          setImgCandidates(res.candidates);
          if (!imgIsManualRef.current && res.best?.url) {
            setNewItem((prev) => ({ ...prev, image: res.best.url }));
            setImgSourceLabel(res.best.label);
          }
        }
      } finally {
        if (!cancelled) setImgLookupLoading(false);
      }
    }, 650);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showAddItemModal, newItem.name, newItem.sku, newItem.group, categories]);

  useEffect(() => {
    localStorage.setItem("poumon_bills", JSON.stringify(bills));
    if (sqliteReadyRef.current) queueSqliteSync({ bills });
  }, [bills]);

  useEffect(() => {
    localStorage.setItem("poumon_products", JSON.stringify(products));
    if (sqliteReadyRef.current) queueSqliteSync({ products });
  }, [products]);

  useEffect(() => {
    localStorage.setItem("poumon_stockin_bills", JSON.stringify(stockInBills));
    if (sqliteReadyRef.current) queueSqliteSync({ stockInBills });
  }, [stockInBills]);

  useEffect(() => {
    localStorage.setItem("poumon_online_bills", JSON.stringify(onlineBills));
    if (sqliteReadyRef.current) queueSqliteSync({ onlineBills });
  }, [onlineBills]);

  useEffect(() => {
    localStorage.setItem("poumon_custom_offers", JSON.stringify(customOffers));
    if (sqliteReadyRef.current) queueSqliteSync({ kv: { customOffers } });
  }, [customOffers]);

  useEffect(() => {
    localStorage.setItem("poumon_settings", JSON.stringify(settings));
    if (sqliteReadyRef.current) queueSqliteSync({ kv: { settings } });
  }, [settings]);

  // Sync Day / Night / Auto appearance across document root & mobile status bar
  useEffect(() => {
    const mode = settings.themeMode || "day";
    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const applyTheme = () => {
      const isDark = mode === "night" || (mode === "auto" && Boolean(mq?.matches));
      const resolved = isDark ? "dark" : "light";
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", isDark ? "#140f0e" : "#c81e2b");
    };
    applyTheme();
    if (mode === "auto" && mq?.addEventListener) {
      mq.addEventListener("change", applyTheme);
      return () => mq.removeEventListener("change", applyTheme);
    }
    if (mode === "auto" && mq?.addListener) {
      mq.addListener(applyTheme);
      return () => mq.removeListener(applyTheme);
    }
    return undefined;
  }, [settings.themeMode]);

  useEffect(() => {
    localStorage.setItem("poumon_categories", JSON.stringify(categories));
    if (sqliteReadyRef.current) queueSqliteSync({ categories });
  }, [categories]);

  useEffect(() => {
    localStorage.setItem("poumon_top_tabs", JSON.stringify(homeTabs));
    if (sqliteReadyRef.current) queueSqliteSync({ kv: { homeTabs } });
  }, [homeTabs]);

  useEffect(() => {
    localStorage.setItem("poumon_bills_tabs_cfg", JSON.stringify(billsRailCfg));
    if (sqliteReadyRef.current) queueSqliteSync({ kv: { billsRailCfg } });
  }, [billsRailCfg]);

  useEffect(() => {
    localStorage.setItem("poumon_report_sections_cfg", JSON.stringify(reportSectionsCfg));
    if (sqliteReadyRef.current) queueSqliteSync({ kv: { reportSectionsCfg } });
  }, [reportSectionsCfg]);

  useEffect(() => {
    localStorage.setItem("poumon_home_sections_cfg", JSON.stringify(homeSectionsCfg));
    if (sqliteReadyRef.current) queueSqliteSync({ kv: { homeSectionsCfg } });
  }, [homeSectionsCfg]);

  const handleAddHomeTab = ({ label, icon }) => {
    const clean = label.trim();
    if (!clean) return;
    const baseSlug = clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `tab-${Date.now()}`;
    const exists = homeTabs.some((t) => t.id === baseSlug || t.label.toLowerCase() === clean.toLowerCase());
    if (exists) return;
    setHomeTabs((prev) => [...prev, { id: baseSlug, label: clean, icon: icon || "/icons/all.svg" }]);
  };

  const handleDeleteHomeTab = (tabId) => {
    if (tabId === "all") return;
    setHomeTabs((prev) => prev.filter((t) => t.id !== tabId));
    if (activeTab === tabId) setActiveTab("all");
  };

  const handleResetHomeTabs = () => {
    const defaults = TOP_TABS.map((t) => ({ ...t, icon: TAB_ICONS[t.id] || "/icons/all.svg" }));
    setHomeTabs(defaults);
    localStorage.removeItem("poumon_top_tabs");
    setActiveTab("all");
  };

  const handleAddCategory = ({ title, image }) => {
    const clean = title.trim();
    if (!clean) return;
    const baseSlug = clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `cat-${Date.now()}`;
    const exists = categories.some((c) => c.id === baseSlug || c.title.toLowerCase() === clean.toLowerCase());
    if (exists) return;
    const created = {
      id: baseSlug,
      title: clean,
      more: "0 items",
      images: [image, image, image, image]
    };
    setCategories((prev) => [...prev, created]);
  };

  const handleDeleteCategory = (catId) => {
    setCategories((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((c) => c.id !== catId);
    });
    if (selectedGroup === catId) setSelectedGroup(null);
    if (inventoryDept === catId) setInventoryDept("all");
  };

  const handleUpdateCategory = (catId, patch) => {
    setCategories((prev) =>
      prev.map((c) => {
        if (c.id !== catId) return c;
        const nextImages = patch.image
          ? [patch.image, patch.image, patch.image, patch.image]
          : c.images;
        return {
          ...c,
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.image ? { images: nextImages } : {})
        };
      })
    );
  };

  const handleResetCategories = () => {
    setCategories(BESTSELLER_CARDS);
    localStorage.removeItem("poumon_categories");
    setSelectedGroup(null);
    setInventoryDept("all");
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setHintIdx((prev) => (prev + 1) % SEARCH_HINTS.length);
    }, 2200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setSearchFocused(false);
  }, [activeNav]);

  useEffect(() => {
    const onDocDown = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const fetchLiveWeather = React.useCallback(async () => {
    try {
      const res = await fetch(
        "https://api.open-meteo.com/v1/forecast?latitude=22.625&longitude=88.378&current=temperature_2m,weather_code,relative_humidity_2m&timezone=Asia%2FKolkata"
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.current) {
        setWeather({
          temp: Math.round(data.current.temperature_2m),
          code: Number(data.current.weather_code ?? 0),
          humidity: data.current.relative_humidity_2m ?? null,
          updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        });
      }
    } catch {
      // keep existing or fallback silently
    }
  }, []);

  useEffect(() => {
    fetchLiveWeather();
    const timer = setInterval(fetchLiveWeather, 600000);
    return () => clearInterval(timer);
  }, [fetchLiveWeather]);

  // Toast notifications disabled globally per user preference
  const notify = () => {};

  const applyScannedBarcode = (rawCode, target = scannerTarget) => {
    const clean = String(rawCode || "").trim();
    if (!clean) return false;
    const lc = clean.toLowerCase();
    const dbMatch = BARCODE_DB[clean];
    const exactSku = products.find((p) => p.sku.toLowerCase() === lc);

    if (target === "cart") {
      const targetProd =
        exactSku ||
        (dbMatch
          ? products.find((p) => p.name.toLowerCase() === dbMatch.name.toLowerCase())
          : null) ||
        products.find((p) => p.name.toLowerCase().includes(lc));

      if (targetProd) {
        updateQty(targetProd.id, 1);
        notify(`Added to cart: ${targetProd.name} (+1)`);
        setShowScanner(false);
        return true;
      }

      if (dbMatch) {
        const newProd = {
          id: Date.now(),
          name: dbMatch.name,
          sku: clean,
          unit: dbMatch.unit,
          price: dbMatch.price,
          cost: dbMatch.cost,
          stock: 25,
          expiry: "2027-06-30",
          gst: dbMatch.gst,
          group: dbMatch.group,
          tab: "all",
          image: dbMatch.image
        };
        setProducts((prev) => [newProd, ...prev]);
        setCart((prev) => ({ ...prev, [newProd.id]: (prev[newProd.id] || 0) + 1 }));
        notify(`Scanned & added: ${newProd.name}`);
        setShowScanner(false);
        return true;
      }

      notify(`No matching SKU found for "${clean}"`);
      return false;
    }

    if (exactSku) {
      setNewItem((prev) => ({
        ...prev,
        sku: exactSku.sku,
        name: exactSku.name,
        price: String(exactSku.price),
        cost: String(exactSku.cost),
        unit: exactSku.unit,
        gst: exactSku.gst,
        group: exactSku.group,
        image: exactSku.image || ""
      }));
      setImgSourceLabel(exactSku.image ? "Store" : "");
      notify(`Found in store: ${exactSku.name}`);
    } else if (dbMatch) {
      setNewItem((prev) => ({
        ...prev,
        sku: clean,
        name: dbMatch.name,
        price: String(dbMatch.price),
        cost: String(dbMatch.cost),
        unit: dbMatch.unit,
        gst: dbMatch.gst,
        group: dbMatch.group,
        image: dbMatch.image || ""
      }));
      setImgSourceLabel(dbMatch.image ? "Matched" : "");
      notify(`Scanned ${dbMatch.name} (${clean})`);
    } else {
      setNewItem((prev) => ({ ...prev, sku: clean }));
      setImgSourceLabel("");
      notify(`Barcode captured: ${clean}`);
    }
    setShowScanner(false);
    return true;
  };

  // Live Camera & BarcodeDetector Effect
  useEffect(() => {
    if (!showScanner) return;
    let stream = null;
    let rafId = null;
    let cancelled = false;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setScannerStatus("Camera unavailable — enter or scan with USB scanner below");
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if ("BarcodeDetector" in window) {
          const detector = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "code_128", "qr_code"] });
          setScannerStatus("Scanning live camera...");
          const scanLoop = async () => {
            if (cancelled || !videoRef.current) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0) {
                applyScannedBarcode(codes[0].rawValue, scannerTarget);
                return;
              }
            } catch {
              // ignore frame read errors
            }
            rafId = requestAnimationFrame(scanLoop);
          };
          rafId = requestAnimationFrame(scanLoop);
        } else {
          setScannerStatus("Live preview active — enter code below or use USB scanner");
        }
      } catch {
        setScannerStatus(
          scannerTarget === "cart"
            ? "Camera unavailable — type SKU/barcode or tap a quick item below"
            : "Camera permission denied — type barcode or use USB scanner"
        );
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [showScanner, products, scannerTarget]);

  const updateQty = (id, delta) => {
    setCart((prev) => {
      const next = (prev[id] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  // Cart Calculations with GST
  const cartSummary = useMemo(() => {
    let itemCount = 0;
    let subtotal = 0;
    let costTotal = 0;
    let rawGst = 0;
    const lineItems = [];

    for (const [id, qty] of Object.entries(cart)) {
      const prod = products.find((p) => p.id === Number(id));
      if (!prod || qty <= 0) continue;
      const lineSub = prod.price * qty;
      const lineGst = (lineSub * prod.gst) / 100;
      itemCount += qty;
      subtotal += lineSub;
      costTotal += prod.cost * qty;
      rawGst += lineGst;
      lineItems.push({ ...prod, qty, lineSub, lineGst });
    }

    const rawFlat = Math.max(0, Number(flatDiscount) || 0);
    const clampedPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
    const discountAmount =
      discountMode === "flat"
        ? Math.min(subtotal, rawFlat)
        : (subtotal * clampedPct) / 100;
    const effectiveDiscountPercent =
      subtotal > 0 ? Math.min(100, (discountAmount / subtotal) * 100) : 0;
    const discountedSub = Math.max(0, subtotal - discountAmount);
    const gstTotal = subtotal > 0 ? rawGst * (discountedSub / subtotal) : 0;
    const rawGrand = discountedSub + gstTotal;
    const grandTotal = settings.roundOffTotal
      ? Math.round(rawGrand)
      : Math.round(rawGrand * 100) / 100;

    return {
      itemCount,
      subtotal,
      discountAmount: Math.round(discountAmount * 100) / 100,
      effectiveDiscountPercent: Math.round(effectiveDiscountPercent * 100) / 100,
      gstTotal: Math.round(gstTotal * 100) / 100,
      costTotal,
      grandTotal,
      lineItems
    };
  }, [cart, products, discountPercent, discountMode, flatDiscount, settings.roundOffTotal]);

  // Live Financial & GST Analytics from all saved bills
  const analytics = useMemo(() => {
    let totalIncome = 0;
    let totalCost = 0;
    let totalGst = 0;
    const gstSlabs = {};
    const payModes = { UPI: 0, Cash: 0 };

    for (const bill of bills) {
      totalIncome += bill.grandTotal;
      totalCost += bill.costTotal;
      totalGst += bill.gstTotal;
      payModes[bill.paymentMode] = (payModes[bill.paymentMode] || 0) + bill.grandTotal;

      const billSubtotal = bill.items.reduce((s, it) => s + it.price * it.qty, 0);
      const discFactor =
        bill.discountMode === "flat" && bill.discountAmount != null && billSubtotal > 0
          ? Math.max(0, 1 - Math.min(billSubtotal, bill.discountAmount) / billSubtotal)
          : 1 - (bill.discountPercent || 0) / 100;
      for (const it of bill.items) {
        const slab = it.gst || 0;
        const tax = ((it.price * it.qty * slab) / 100) * discFactor;
        gstSlabs[slab] = (gstSlabs[slab] || 0) + tax;
      }
    }

    const netRevenueExGst = totalIncome - totalGst;
    const netProfit = netRevenueExGst - totalCost;
    const marginPct = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : "0.0";

    return {
      billCount: bills.length,
      totalIncome: Math.round(totalIncome),
      totalCost: Math.round(totalCost),
      totalGst: Math.round(totalGst * 100) / 100,
      netProfit: Math.round(netProfit),
      marginPct,
      gstSlabs,
      payModes
    };
  }, [bills]);

  const filteredProducts = products.filter((p) => {
    const matchTab = activeTab === "all" || p.tab === activeTab;
    const matchGroup = !selectedGroup || p.group === selectedGroup;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q);
    return matchTab && matchGroup && matchSearch;
  });

  const handleGenerateBill = () => {
    if (cartSummary.itemCount === 0) {
      notify("Add items to cart first!");
      return;
    }

    const billNo = editingBill?.billNo || `${settings.invoicePrefix || "PM-2026-"}${String(105 + bills.length).padStart(4, "0")}`;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const newBill = {
      billNo,
      date: editingBill?.date || `Today, ${timeStr}`,
      customer: customerName.trim() || "Walk-in Customer",
      phone: customerPhone.trim(),
      paymentMode,
      discountMode,
      discountAmount: cartSummary.discountAmount,
      discountPercent: cartSummary.effectiveDiscountPercent,
      subtotal: cartSummary.subtotal,
      gstTotal: cartSummary.gstTotal,
      costTotal: cartSummary.costTotal,
      grandTotal: cartSummary.grandTotal,
      items: cartSummary.lineItems.map((it) => ({
        id: it.id,
        name: it.name,
        qty: it.qty,
        price: it.price,
        cost: it.cost,
        gst: it.gst
      }))
    };

    if (editingBill) {
      setBills((prev) => prev.map((b) => (b.billNo === editingBill.billNo ? newBill : b)));
    } else {
      setBills((prev) => [newBill, ...prev]);
      // FEFO: Deduct sold quantities from earliest-expiring batches first
      setProducts((prev) =>
        prev.map((p) => {
          const sold = cartSummary.lineItems.find((li) => li.id === p.id);
          return sold ? deductFefoBatches(p, sold.qty) : p;
        })
      );
    }
    setActiveReceipt(newBill);
    setEditingBill(null);
    setCart({});
    setDiscountPercent(Number(settings.defaultDiscount) || 0);
    setFlatDiscount("");
    setDiscountMode("pct");
    setPaymentMode(settings.defaultPayment || "UPI");
    setInlineScanCode("");
    setCustomerPhone("");
    if (settings.autoPrintOnSave) {
      setTimeout(() => printCurrentView(`Invoice-${billNo}`), 220);
    }
    notify(
      editingBill
        ? `Updated ${billNo}! ₹${newBill.grandTotal}`
        : `Bill ${billNo} generated! ₹${newBill.grandTotal}`
    );
  };

  const openBillInEditor = (bill) => {
    if (!bill) return;
    const nextCart = {};
    for (const it of bill.items || []) {
      const matched =
        products.find((p) => p.id === it.id) ||
        products.find((p) => p.name.toLowerCase() === (it.name || "").toLowerCase());
      if (matched) {
        nextCart[matched.id] = (nextCart[matched.id] || 0) + (it.qty || 1);
      }
    }
    setActiveReceipt(bill);
    setCartCleared(false);
    setEditingBill(Object.keys(nextCart).length > 0 ? { billNo: bill.billNo, date: bill.date } : null);
    setCart(nextCart);
    setCustomerName(bill.customer || "Walk-in Customer");
    setCustomerPhone(bill.phone || "");
    setPaymentMode(bill.paymentMode || "UPI");
    if (bill.discountMode === "flat" && bill.discountAmount > 0) {
      setDiscountMode("flat");
      setFlatDiscount(String(bill.discountAmount));
      setDiscountPercent(0);
    } else {
      setDiscountMode("pct");
      setFlatDiscount("");
      setDiscountPercent(bill.discountPercent || 0);
    }
    setInlineScanCode("");
    setShowCartDrawer(false);
    setActiveNav("print");
    notify(`Loaded ${bill.billNo} (${(bill.items || []).length} items)`);
  };

  const handleReAddBill = (bill) => {
    const nextCart = { ...cart };
    for (const item of bill.items) {
      nextCart[item.id] = (nextCart[item.id] || 0) + item.qty;
    }
    setCart(nextCart);
    setActiveNav("home");
    notify(`Loaded items from ${bill.billNo} into cart`);
  };

  const handlePickProductImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 320, 0.78);
      imgIsManualRef.current = true;
      setNewItem((prev) => ({ ...prev, image: dataUrl }));
      setImgSourceLabel("Uploaded");
    } catch {
      setImgSourceLabel("Invalid");
    } finally {
      e.target.value = "";
    }
  };

  const handleAutoFindProductImage = async () => {
    if (imgLookupLoading) return;
    imgIsManualRef.current = false;
    const cleanName = newItem.name.trim();
    const cleanSku = newItem.sku?.trim() || "";
    if (!cleanName && !cleanSku) {
      const fallback = matchLocalProductImage("", newItem.group, categories);
      setNewItem((prev) => ({ ...prev, image: fallback.url }));
      setImgSourceLabel(fallback.label);
      setImgCandidates([fallback]);
      return;
    }
    setImgLookupLoading(true);
    setImgSourceLabel("Searching...");
    try {
      const res = await fetchAutoProductImageCandidates(cleanName, cleanSku, newItem.group, categories, 5);
      setImgCandidates(res.candidates || []);
      if (res.best?.url) {
        setNewItem((prev) => ({ ...prev, image: res.best.url }));
        setImgSourceLabel(res.best.label);
      }
    } finally {
      setImgLookupLoading(false);
    }
  };

  const handleAddCustomProduct = async (e) => {
    e.preventDefault();
    if (imgLookupLoading) return;
    const addQty = Math.max(1, Number(newItem.stock) || 1);
    const expDate = newItem.expiry || addMonthsIso(3);
    const cleanName = newItem.name.trim();
    const cleanSku = newItem.sku?.trim() || "";
    if (!cleanName) return;

    // Match existing product by SKU (preferred) or exact name (case-insensitive)
    const matched = products.find(
      (p) =>
        (cleanSku && p.sku.toLowerCase() === cleanSku.toLowerCase()) ||
        p.name.toLowerCase() === cleanName.toLowerCase()
    );

    const manualImage = newItem.image?.trim() || "";

    if (matched) {
      let nextImage = manualImage || matched.image;
      if (!nextImage) {
        setImgLookupLoading(true);
        const found = await fetchAutoProductImage(cleanName, cleanSku || matched.sku, newItem.group || matched.group, categories);
        nextImage = found.url;
        setImgLookupLoading(false);
      }
      const priceOverride = Number(newItem.price) > 0 ? Number(newItem.price) : matched.price;
      const costOverride = Number(newItem.cost) > 0 ? Number(newItem.cost) : matched.cost;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === matched.id
            ? addBatchToProduct(p, addQty, expDate, {
                price: priceOverride,
                cost: costOverride,
                gst: newItem.gst !== "" ? Number(newItem.gst) : p.gst,
                image: nextImage
              })
            : p
        )
      );
    } else {
      const price = Number(newItem.price);
      if (price <= 0) return;
      const cost = Number(newItem.cost) || Math.round(price * 0.78);
      let resolvedImage = manualImage;
      if (!resolvedImage) {
        setImgLookupLoading(true);
        const found = await fetchAutoProductImage(cleanName, cleanSku, newItem.group, categories);
        resolvedImage = found.url;
        setImgLookupLoading(false);
      }
      const created = {
        id: Date.now(),
        sku: cleanSku || `PM-${Math.floor(100 + Math.random() * 899)}`,
        name: cleanName,
        unit: newItem.unit || "1 pc",
        price,
        mrp: Math.round(price * 1.1),
        cost,
        gst: Number(newItem.gst),
        stock: addQty,
        expiry: expDate,
        batches: [{ id: `b-${Date.now()}`, qty: addQty, expiry: expDate }],
        image: resolvedImage || "/images/chips.jpg",
        group: newItem.group,
        tab: "all"
      };
      setProducts((prev) => [created, ...prev]);
    }

    setNewItem({
      name: "",
      sku: "",
      unit: "1 pc",
      price: "",
      cost: "",
      stock: 25,
      expiry: addMonthsIso(3),
      gst: Number(settings.defaultGst ?? 5),
      group: "snacks",
      image: ""
    });
    imgIsManualRef.current = false;
    setImgSourceLabel("");
    setShowAddItemModal(false);
  };

  const handleExportCSV = () => {
    downloadDataset("csv", "poumon-mini-mall-gst-report", bills, "Poumon Mini Mall GST Report");
    notify("Downloaded GST & Sales CSV Report");
  };

  const handleUniversalUpload = (fileName, text, hint = "auto") => {
    try {
      const parsed = parseUploadedFileContent(fileName, text);
      let importedProducts = 0;
      let importedBills = 0;

      if (parsed.type === "json") {
        const d = parsed.data;
        if (d && typeof d === "object" && !Array.isArray(d)) {
          if (Array.isArray(d.products)) {
            const np = d.products.map(normalizeImportedProduct).filter(Boolean);
            if (np.length > 0) {
              setProducts((prev) => [...np, ...prev]);
              importedProducts = np.length;
            }
          }
          if (Array.isArray(d.bills)) {
            const nb = d.bills.map(normalizeImportedBill).filter(Boolean);
            if (nb.length > 0) {
              setBills((prev) => [...nb, ...prev]);
              importedBills = nb.length;
            }
          }
          if (d.billNo && d.items) {
            const nb = normalizeImportedBill(d);
            if (nb) {
              setActiveReceipt(nb);
              setBills((prev) => [nb, ...prev]);
              importedBills = 1;
            }
          }
        } else if (Array.isArray(d) && d.length > 0) {
          const looksBill = hint === "bills" || ("billNo" in d[0]) || ("grandTotal" in d[0]);
          if (looksBill) {
            const nb = d.map(normalizeImportedBill).filter(Boolean);
            setBills((prev) => [...nb, ...prev]);
            importedBills = nb.length;
          } else {
            const np = d.map(normalizeImportedProduct).filter(Boolean);
            setProducts((prev) => [...np, ...prev]);
            importedProducts = np.length;
          }
        }
      } else if (parsed.type === "rows" && parsed.rows.length > 0) {
        const first = parsed.rows[0];
        const looksBill = hint === "bills" || ("billNo" in first) || ("BillNo" in first) || ("grandTotal" in first) || ("GrandTotal" in first);
        if (looksBill) {
          const nb = parsed.rows.map(normalizeImportedBill).filter(Boolean);
          if (nb.length > 0) {
            setBills((prev) => [...nb, ...prev]);
            importedBills = nb.length;
          }
        } else {
          const np = parsed.rows.map(normalizeImportedProduct).filter(Boolean);
          if (np.length > 0) {
            setProducts((prev) => [...np, ...prev]);
            importedProducts = np.length;
          }
        }
      }

      if (importedProducts === 0 && importedBills === 0) {
        notify(`Could not detect valid items/bills in ${fileName}`);
      } else {
        const parts = [];
        if (importedProducts > 0) parts.push(`${importedProducts} products`);
        if (importedBills > 0) parts.push(`${importedBills} bills`);
        notify(`Uploaded ${parts.join(" & ")} from ${fileName}`);
      }
    } catch (err) {
      notify(`Upload error: ${err.message}`);
    }
  };

  const receiptToShow =
    cartCleared && cartSummary.itemCount === 0
      ? null
      : activeReceipt || (cartSummary.itemCount > 0 ? null : bills[0]);
  const totalBillsCount = bills.length + stockInBills.length + onlineBills.length;
  const cartNotifCount = cartSummary.itemCount > 0 ? cartSummary.itemCount : bills.length;
  const cartBadgeLabel =
    cartSummary.itemCount > 0
      ? `₹${Math.round(cartSummary.grandTotal).toLocaleString("en-IN")}`
      : `₹${Math.round(analytics.totalIncome).toLocaleString("en-IN")}`;

  const computeProductOfferMeta = (p) => {
    const price = Number(p.price) || 0;
    const cost = Number(p.cost) || Math.round(price * 0.78);
    const profit = Math.max(0, price - cost);
    const marginPct = price > 0 ? Math.round((profit / price) * 100) : 0;
    let daysLeft = 999;
    if (p.expiry && p.expiry !== "N/A") {
      const d = new Date(p.expiry);
      if (!Number.isNaN(d.getTime())) {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        daysLeft = Math.ceil((d - now) / 86400000);
      }
    }
    let suggestedPct = Math.min(10, Math.max(5, Math.floor(marginPct * 0.4)));
    let reason = "Steady margin promo";
    let tag = "STORE PICK";
    let tone = "green";
    if (daysLeft <= (Number(settings.expiryAlertDays) || 45)) {
      suggestedPct = Math.min(15, Math.max(5, Math.floor(marginPct * 0.65)));
      reason = `Expiring in ${Math.max(1, daysLeft)}d — clear stock`;
      tag = "EXPIRING";
      tone = "amber";
    } else if (marginPct >= 25) {
      suggestedPct = Math.min(15, Math.max(8, Math.floor(marginPct * 0.5)));
      reason = `${marginPct}% margin — safe promo`;
      tag = "HIGH MARGIN";
      tone = "violet";
    } else if ((p.stock ?? 0) >= 60) {
      suggestedPct = Math.min(10, Math.max(5, Math.floor(marginPct * 0.45)));
      reason = `${p.stock} pcs in stock — boost sales`;
      tag = "HIGH STOCK";
      tone = "blue";
    }
    if (profit <= 2) suggestedPct = 0;
    const offerPrice = Math.max(1, Math.round(price * (1 - suggestedPct / 100)));
    const netProfitAfter = offerPrice - cost;
    return {
      price,
      cost,
      profit,
      marginPct,
      daysLeft,
      suggestedPct,
      offerPrice,
      netProfitAfter,
      reason,
      tag,
      tone
    };
  };

  // Combined Custom + Auto-Suggested Store Offers + Company Brand Offers
  const allOffers = useMemo(() => {
    const customList = customOffers
      .map((co) => {
        const prod = products.find((p) => p.sku === co.sku);
        if (!prod) return null;
        const val = Number(co.discVal) || 0;
        const offerPrice =
          co.discType === "flat"
            ? Math.max(1, Math.round(prod.price - val))
            : Math.max(1, Math.round(prod.price * (1 - val / 100)));
        return {
          id: co.id,
          isCustom: true,
          company: co.label || "Store Offer",
          tab: prod.tab || "all",
          sku: prod.sku,
          title: prod.name,
          badge: co.discType === "flat" ? `₹${val} OFF` : `${val}% OFF`,
          discType: co.discType,
          discVal: val,
          offerPrice,
          profitAfter: offerPrice - prod.cost,
          img: prod.image,
          tone: "green"
        };
      })
      .filter(Boolean);

    const companyMapped = COMPANY_OFFERS.map((co) => {
      const prod = products.find((p) => p.sku === co.sku);
      const profitAfter = prod ? co.offerPrice - prod.cost : null;
      return { ...co, profitAfter };
    });

    const usedSkus = new Set([...customList.map((c) => c.sku), ...companyMapped.map((c) => c.sku)]);
    const smartAuto = products
      .filter((p) => !usedSkus.has(p.sku))
      .map((p) => {
        const meta = computeProductOfferMeta(p);
        if (meta.suggestedPct <= 0) return null;
        return {
          id: `smart-${p.id}`,
          isSmart: true,
          company: meta.tag,
          tab: p.tab || "all",
          sku: p.sku,
          title: p.name,
          badge: `${meta.suggestedPct}% OFF`,
          discType: "pct",
          discVal: meta.suggestedPct,
          offerPrice: meta.offerPrice,
          profitAfter: meta.netProfitAfter,
          reason: meta.reason,
          img: p.image,
          tone: meta.tone
        };
      })
      .filter(Boolean)
      .slice(0, 6);

    return [...customList, ...smartAuto, ...companyMapped];
  }, [customOffers, products]);

  const openOfferBuilderFor = (prodOrSku) => {
    const prod =
      typeof prodOrSku === "string"
        ? products.find((p) => p.sku === prodOrSku) || products[0]
        : prodOrSku || products[0];
    if (!prod) return;
    const meta = computeProductOfferMeta(prod);
    setOfferDraft({
      sku: prod.sku,
      label: meta.tag === "EXPIRING" ? "Clearance" : "Store Promo",
      discType: "pct",
      discVal: String(meta.suggestedPct || 5)
    });
    setShowOfferBuilder(true);
  };

  const handleSaveCustomOffer = (e) => {
    e.preventDefault();
    const val = Math.max(0, Number(offerDraft.discVal) || 0);
    if (!offerDraft.sku || val <= 0) return;
    const created = {
      id: `cust-${Date.now()}`,
      sku: offerDraft.sku,
      label: offerDraft.label.trim() || "Store Offer",
      discType: offerDraft.discType,
      discVal: val
    };
    setCustomOffers((prev) => [created, ...prev.filter((o) => o.sku !== offerDraft.sku)]);
    setShowOfferBuilder(false);
  };

  const handleApplyCompanyOffer = (offer) => {
    const prod = products.find((p) => p.sku.toLowerCase() === offer.sku.toLowerCase());
    if (prod) {
      updateQty(prod.id, 1);
    }
    if (offer.discType === "flat") {
      setDiscountMode("flat");
      setFlatDiscount(String(offer.discVal));
      setDiscountPercent(0);
    } else {
      setDiscountMode("pct");
      setFlatDiscount("");
      setDiscountPercent(offer.discVal);
    }
  };

  const searchPlaceholder = useMemo(() => {
    if (activeNav === "categories") return 'Search store stock, SKU or expiry "PM-101"';
    if (activeNav === "bills") return "Search bills, customer, Blinkit or supplier";
    if (activeNav === "print") return 'Search item to add to bill "PM-101"';
    if (activeNav === "reports") return 'Search KPI, GST, brand or SKU "Earbuds"';
    return `Search item, company or offer ${SEARCH_HINTS[hintIdx]}`;
  }, [activeNav, hintIdx]);

  // Page-scoped live search suggestions
  const searchSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (activeNav === "home") {
      const matchedOffers = allOffers.filter((o) => {
        if (activeTab !== "all" && o.tab !== activeTab && !q) return false;
        if (!q) return true;
        return (
          o.company.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          o.badge.toLowerCase().includes(q) ||
          o.tab.toLowerCase().includes(q) ||
          o.sku.toLowerCase().includes(q) ||
          "offer".includes(q) ||
          "discount".includes(q)
        );
      })
        .slice(0, q ? 3 : 2)
        .map((o) => {
          const prod = products.find((p) => p.sku === o.sku);
          return {
            id: o.id,
            img: prod?.image || o.img,
            title: `${o.company} · ${o.title}`,
            sub: `${o.badge} · Profit +₹${o.profitAfter ?? 0}/unit (MRP ₹${prod?.price || o.offerPrice})`,
            badge: `₹${o.offerPrice}`,
            actionText: "Apply Offer",
            onPick: () => {
              handleApplyCompanyOffer(o);
              setSearchFocused(false);
            }
          };
        });

      const pool = q
        ? products.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q)
          )
        : products.slice(0, 3);
      const prodRows = pool.slice(0, 4).map((p) => ({
        id: `p-${p.id}`,
        img: p.image,
        title: p.name,
        sub: `${p.sku} · GST ${p.gst}% · Stock ${p.stock}`,
        badge: `₹${p.price}`,
        actionText: "+ Add",
        onPick: () => {
          updateQty(p.id, 1);
          setSearchFocused(false);
        }
      }));
      return [...matchedOffers, ...prodRows].slice(0, 5);
    }

    if (activeNav === "print") {
      const pool = (
        q
          ? products.filter(
              (p) =>
                p.name.toLowerCase().includes(q) ||
                p.sku.toLowerCase().includes(q)
            )
          : products
      )
        .slice()
        .sort((a, b) => {
          if (q) {
            const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
            const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
            if (aStarts !== bStarts) return aStarts - bStarts;
          }
          return a.name.localeCompare(b.name);
        });
      return pool.slice(0, 8).map((p) => ({
        id: `p-${p.id}`,
        img: p.image,
        title: p.name,
        letter: (p.name[0] || "#").toUpperCase(),
        sub: `${p.sku} · GST ${p.gst}% · Stock ${p.stock}`,
        badge: `₹${p.price}`,
        actionText: "+ Add to Bill",
        onPick: () => {
          updateQty(p.id, 1);
          setSearch("");
          setSearchFocused(false);
        }
      }));
    }

    if (activeNav === "categories") {
      const pool = products
        .filter((p) => {
          if (invLetter !== "ALL" && (p.name[0] || "").toUpperCase() !== invLetter) {
            return false;
          }
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.expiry || "").toLowerCase().includes(q)
          );
        })
        .sort((a, b) => {
          if (q) {
            const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
            const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
            if (aStarts !== bStarts) return aStarts - bStarts;
          }
          return a.name.localeCompare(b.name);
        });
      return pool.map((p) => ({
        id: `inv-${p.id}`,
        img: p.image,
        title: p.name,
        letter: (p.name[0] || "#").toUpperCase(),
        sub: `${p.sku} · Stock ${p.stock} pcs · Exp ${p.expiry || "N/A"}`,
        badge: p.gst > 0 ? `GST ${p.gst}%` : "Exempt",
        actionText: "Filter",
        onPick: () => {
          setInventoryDept("all");
          setInventoryFilter("all");
          setSearch(p.name);
          setInvLetter("ALL");
          setSearchFocused(false);
        }
      }));
    }

    if (activeNav === "bills") {
      const allStreams = [
        ...bills.map((b) => ({
          ...b,
          kind: "walkin",
          party: b.customer || "Walk-in Customer",
          img: products.find((p) => p.id === b.items?.[0]?.id)?.image || "/icons/bill-walkin-3d.png"
        })),
        ...onlineBills.map((b) => ({ ...b, kind: "online", img: "/icons/bill-online-3d.png?v=2" })),
        ...stockInBills.map((b) => ({ ...b, kind: "stock-in", img: "/icons/bill-stockin-3d.png" }))
      ];
      const pool = allStreams
        .filter((b) => {
          const ch = (b.party?.trim()?.[0] || "#").toUpperCase();
          if (billLetter !== "ALL" && ch !== billLetter) return false;
          if (!q) return true;
          return (
            b.billNo.toLowerCase().includes(q) ||
            (b.party || "").toLowerCase().includes(q) ||
            (b.itemsText || "").toLowerCase().includes(q) ||
            (b.paymentMode || "").toLowerCase().includes(q)
          );
        })
        .sort((a, b) => {
          const ap = (a.party || "").toLowerCase();
          const bp = (b.party || "").toLowerCase();
          if (q) {
            const aStarts = ap.startsWith(q) ? 0 : 1;
            const bStarts = bp.startsWith(q) ? 0 : 1;
            if (aStarts !== bStarts) return aStarts - bStarts;
          }
          return ap.localeCompare(bp);
        });
      return pool.map((b) => ({
        id: `b-${b.kind}-${b.billNo}`,
        img: b.img,
        letter: (b.party?.trim()?.[0] || "#").toUpperCase(),
        title: `${b.party} · ${b.billNo}`,
        sub: `${b.kind.toUpperCase()} · ${b.date} · ${b.paymentMode}`,
        badge: `₹${b.grandTotal.toFixed(0)}`,
        actionText: b.kind === "walkin" ? "Open" : "Filter",
        onPick: () => {
          if (b.kind === "walkin") {
            openBillInEditor(b);
          } else {
            setSearch(b.billNo);
          }
          setBillLetter("ALL");
          setSearchFocused(false);
        }
      }));
    }

    if (activeNav === "reports") {
      const kpiItems = [
        { id: "k-inc", title: "Total Income", sub: "Bills & shift revenue", badge: `₹${analytics.totalIncome}`, kind: "kpi", val: "income" },
        { id: "k-cost", title: "Stock Cost / Loss", sub: "COGS & wastage audit", badge: `₹${analytics.totalCost}`, kind: "kpi", val: "cost" },
        { id: "k-prof", title: "Net Profit", sub: `${analytics.marginPct}% margin driver`, badge: `₹${analytics.netProfit}`, kind: "kpi", val: "profit" },
        { id: "k-gst", title: "GST Liability Ledger", sub: "CGST + SGST slab report", badge: `₹${analytics.totalGst}`, kind: "kpi", val: "gst" },
        { id: "k-upi", title: "UPI Payments", sub: "Digital counter split", badge: `₹${analytics.payModes?.UPI || 0}`, kind: "pay", val: "UPI" },
        { id: "k-cash", title: "Cash Collected", sub: "Drawer cash transactions", badge: `₹${analytics.payModes?.Cash || 0}`, kind: "pay", val: "Cash" }
      ];
      const matchedKpis = q
        ? kpiItems.filter((k) => k.title.toLowerCase().includes(q) || k.sub.toLowerCase().includes(q))
        : kpiItems.slice(0, 3);
      const matchedProds = q
        ? products
            .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
            .slice(0, 3)
            .map((p) => ({
              id: `rb-${p.id}`,
              img: p.image,
              title: p.name,
              sub: `Inspect live chart · ${p.sku}`,
              badge: `₹${p.price}`,
              actionText: "Chart",
              onPick: () => {
                setReportFocus({
                  kind: "brand",
                  value: {
                    name: p.name,
                    cat: p.sku,
                    img: p.image,
                    sellPrice: p.price,
                    costPrice: p.cost,
                    isProduct: true,
                    stock: p.stock,
                    expiry: p.expiry,
                    gst: p.gst
                  },
                  ts: Date.now()
                });
                setSearchFocused(false);
              }
            }))
        : [];
      return [
        ...matchedKpis.map((k) => ({
          id: k.id,
          img: null,
          title: k.title,
          sub: k.sub,
          badge: k.badge,
          actionText: "Open",
          onPick: () => {
            setReportFocus({ kind: k.kind, value: k.val, ts: Date.now() });
            setSearchFocused(false);
          }
        })),
        ...matchedProds
      ].slice(0, 5);
    }

    return [];
  }, [activeNav, search, products, bills, onlineBills, stockInBills, analytics, invLetter, billLetter]);

  const billLetters = useMemo(() => {
    const set = new Set();
    for (const b of [
      ...bills.map((x) => x.customer || "Walk-in Customer"),
      ...onlineBills.map((x) => x.party || ""),
      ...stockInBills.map((x) => x.party || "")
    ]) {
      const ch = (String(b).trim()?.[0] || "").toUpperCase();
      if (/[A-Z]/.test(ch)) set.add(ch);
    }
    return ["ALL", ...Array.from(set).sort()];
  }, [bills, onlineBills, stockInBills]);

  const inventoryLetters = useMemo(() => {
    const set = new Set();
    for (const p of products) {
      const ch = (p.name?.trim()?.[0] || "").toUpperCase();
      if (/[A-Z]/.test(ch)) set.add(ch);
    }
    return ["ALL", ...Array.from(set).sort()];
  }, [products]);

  const renderHighlightedTitle = (title, query) => {
    const q = query.trim();
    if (!q) return title;
    const idx = title.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return title;
    return (
      <>
        {title.slice(0, idx)}
        <mark className="ssd-hl">{title.slice(idx, idx + q.length)}</mark>
        {title.slice(idx + q.length)}
      </>
    );
  };

  const handleAiAppCommand = async (cmd, langFamily = "en") => {
    if (!cmd || !cmd.type) return { ok: false, spokenReply: "" };
    const t = cmd.type;
    const tr = (en, bn, hi) => (langFamily === "bn" ? bn : langFamily === "hi" ? hi : en);

    if (t === "CLOSE_AI") {
      setShowStaffModal(false);
      return { ok: true, title: "Closed", text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "SET_THEME" && ["day", "night", "auto"].includes(cmd.mode)) {
      setSettings((prev) => ({ ...prev, themeMode: cmd.mode }));
      notify(`Theme: ${cmd.mode.toUpperCase()}`);
      return { ok: true, title: cmd.title || "Theme Updated", text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "TOGGLE_SETTING" && cmd.key) {
      setSettings((prev) => {
        const nextVal = cmd.value === true || cmd.value === false ? cmd.value : !prev[cmd.key];
        return { ...prev, [cmd.key]: nextVal };
      });
      return { ok: true, title: cmd.title || "Setting Updated", text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "OPEN_MODAL") {
      setShowStaffModal(false);
      if (cmd.modal === "addItem") setShowAddItemModal(true);
      else if (cmd.modal === "scanner") {
        setScannerTarget("product");
        setManualBarcode("");
        setShowScanner(true);
      } else if (cmd.modal === "offer") {
        setShowOfferBuilder(true);
      }
      return { ok: true, title: cmd.title, text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "NAVIGATE" && cmd.target) {
      setShowCartDrawer(false);
      setActiveNav(cmd.target);
      return {
        ok: true,
        title: cmd.title || "Opened",
        text: cmd.replyText,
        spokenReply: cmd.replyText,
        actions: [{ label: `View ${cmd.title || cmd.target}`, type: "nav", payload: cmd.target }]
      };
    }

    if (t === "UPDATE_PRICE" && cmd.productId && Number(cmd.price) > 0) {
      const nextPrice = Number(cmd.price);
      setProducts((prev) =>
        prev.map((p) => (p.id === cmd.productId ? { ...p, price: nextPrice } : p))
      );
      notify(`${cmd.productName || "Item"} price → ₹${nextPrice}`);
      return { ok: true, title: cmd.title, text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "ADD_STOCK" && cmd.productId && Number(cmd.qty) > 0) {
      const addQty = Math.max(1, Number(cmd.qty));
      const expDate = addMonthsIso(3);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === cmd.productId ? addBatchToProduct(p, addQty, expDate) : p
        )
      );
      notify(`+${addQty} stock added to ${cmd.productName || "item"}`);
      return { ok: true, title: cmd.title, text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "CLEAR_CART") {
      setCart({});
      setEditingBill(null);
      setActiveReceipt(null);
      setCartCleared(true);
      setDiscountPercent(0);
      setFlatDiscount("");
      setDiscountMode("pct");
      setCustomerName("Walk-in Customer");
      setCustomerPhone("");
      notify("Cart cleared");
      return { ok: true, title: cmd.title, text: cmd.replyText, spokenReply: cmd.replyText };
    }

    if (t === "REMOVE_FROM_CART" && Array.isArray(cmd.items)) {
      setCart((prev) => {
        const next = { ...prev };
        for (const it of cmd.items) {
          delete next[it.id];
        }
        return next;
      });
      return {
        ok: true,
        title: cmd.title,
        text: cmd.replyText,
        spokenReply: cmd.replyText,
        actions: [{ label: "Open Bill Page", type: "nav", payload: "print" }]
      };
    }

    if (t === "ADD_TO_CART" && Array.isArray(cmd.items) && cmd.items.length > 0) {
      setCart((prev) => {
        const next = { ...prev };
        for (const it of cmd.items) {
          next[it.id] = (next[it.id] || 0) + Math.max(1, Number(it.qty) || 1);
        }
        return next;
      });
      setCartCleared(false);
      if (cmd.paymentMode === "UPI" || cmd.paymentMode === "Cash") setPaymentMode(cmd.paymentMode);
      if (cmd.customerName) setCustomerName(cmd.customerName);
      if (cmd.customerPhone) setCustomerPhone(cmd.customerPhone);
      if (cmd.discount) {
        if (cmd.discount.mode === "flat") {
          setDiscountMode("flat");
          setFlatDiscount(cmd.discount.value > 0 ? String(cmd.discount.value) : "");
          setDiscountPercent(0);
        } else {
          setDiscountMode("pct");
          setFlatDiscount("");
          setDiscountPercent(cmd.discount.value);
        }
      }
      return {
        ok: true,
        title: cmd.title || "Added to Cart",
        text: cmd.replyText,
        spokenReply: cmd.replyText,
        actions: [
          { label: "Open Bill Page", type: "nav", payload: "print" },
          { label: "Save Bill Now", type: "prompt", payload: "Save bill" }
        ]
      };
    }

    if (t === "SET_BILL_META") {
      if (cmd.paymentMode === "UPI" || cmd.paymentMode === "Cash") setPaymentMode(cmd.paymentMode);
      if (cmd.customerName) setCustomerName(cmd.customerName);
      if (cmd.customerPhone) setCustomerPhone(cmd.customerPhone);
      if (cmd.discount) {
        if (cmd.discount.mode === "flat") {
          setDiscountMode("flat");
          setFlatDiscount(cmd.discount.value > 0 ? String(cmd.discount.value) : "");
          setDiscountPercent(0);
        } else {
          setDiscountMode("pct");
          setFlatDiscount("");
          setDiscountPercent(cmd.discount.value);
        }
      }
      return {
        ok: true,
        title: cmd.title || "Bill Updated",
        text: cmd.replyText,
        spokenReply: cmd.replyText,
        actions: [{ label: "Open Bill Page", type: "nav", payload: "print" }]
      };
    }

    if (t === "CREATE_AND_SAVE_BILL") {
      const mergedCart = { ...cart };
      const addedItems = Array.isArray(cmd.items) ? cmd.items : [];
      if (addedItems.length > 0) {
        for (const it of addedItems) {
          const prod =
            products.find((p) => p.id === it.id) ||
            products.find((p) => p.name.toLowerCase().includes(String(it.name || "").toLowerCase()));
          if (prod) {
            mergedCart[prod.id] = (mergedCart[prod.id] || 0) + Math.max(1, Number(it.qty) || 1);
          }
        }
      }

      const lineItems = [];
      let subtotal = 0;
      let costTotal = 0;
      let rawGst = 0;
      for (const [idStr, qty] of Object.entries(mergedCart)) {
        const prod = products.find((p) => p.id === Number(idStr));
        if (!prod || qty <= 0) continue;
        const lineSub = prod.price * qty;
        const lineGst = (lineSub * (prod.gst || 0)) / 100;
        subtotal += lineSub;
        costTotal += (prod.cost ?? Math.round(prod.price * 0.78)) * qty;
        rawGst += lineGst;
        lineItems.push({
          id: prod.id,
          name: prod.name,
          qty,
          price: prod.price,
          cost: prod.cost ?? Math.round(prod.price * 0.78),
          gst: prod.gst || 0
        });
      }

      if (lineItems.length === 0) {
        const askMsg = tr(
          "Which items should I put on the bill? For example, '2 milk and 1 bread in cash'.",
          "বিলে কোন কোন আইটেম দেবো বলুন? যেমন '২টো দুধ আর ১টা ব্রেড ক্যাশে'।" ,
          "बिल में कौन से आइटम डालूँ? जैसे '2 दूध और 1 ब्रेड कैश में'।"
        );
        return { ok: false, title: "Add Items First", text: askMsg, spokenReply: askMsg };
      }

      const useMode = cmd.discount ? cmd.discount.mode : discountMode;
      const rawDiscVal = cmd.discount
        ? Number(cmd.discount.value) || 0
        : useMode === "flat"
          ? Number(flatDiscount) || 0
          : Number(discountPercent) || 0;
      const discountAmount =
        useMode === "flat"
          ? Math.min(subtotal, Math.max(0, rawDiscVal))
          : (subtotal * Math.min(99, Math.max(0, rawDiscVal))) / 100;
      const effectivePct = subtotal > 0 ? Math.min(100, (discountAmount / subtotal) * 100) : 0;
      const discountedSub = Math.max(0, subtotal - discountAmount);
      const gstTotal = subtotal > 0 ? Math.round(rawGst * (discountedSub / subtotal) * 100) / 100 : 0;
      const rawGrand = discountedSub + gstTotal;
      const grandTotal = settings.roundOffTotal
        ? Math.round(rawGrand)
        : Math.round(rawGrand * 100) / 100;

      const finalPayMode =
        cmd.paymentMode === "UPI" || cmd.paymentMode === "Cash"
          ? cmd.paymentMode
          : paymentMode || settings.defaultPayment || "UPI";
      const finalCust = cmd.customerName || customerName.trim() || "Walk-in Customer";
      const finalPhone = cmd.customerPhone || customerPhone.trim() || "";
      const billNo = `${settings.invoicePrefix || "PM-2026-"}${String(105 + bills.length).padStart(4, "0")}`;
      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      const newBill = {
        billNo,
        date: `Today, ${timeStr}`,
        customer: finalCust,
        phone: finalPhone,
        paymentMode: finalPayMode,
        discountMode: useMode,
        discountAmount: Math.round(discountAmount * 100) / 100,
        discountPercent: Math.round(effectivePct * 100) / 100,
        subtotal,
        gstTotal,
        costTotal,
        grandTotal,
        items: lineItems
      };

      setBills((prev) => [newBill, ...prev]);
      setProducts((prev) =>
        prev.map((p) => {
          const sold = lineItems.find((li) => li.id === p.id);
          return sold ? deductFefoBatches(p, sold.qty) : p;
        })
      );
      setActiveReceipt(newBill);
      setCartCleared(false);
      setEditingBill(null);
      setCart({});
      setDiscountPercent(Number(settings.defaultDiscount) || 0);
      setFlatDiscount("");
      setDiscountMode("pct");
      setPaymentMode(settings.defaultPayment || "UPI");
      setCustomerName("Walk-in Customer");
      setCustomerPhone("");
      setActiveNav("print");
      notify(`Bill ${billNo} created! ₹${grandTotal}`);

      const itemDesc = lineItems.map((i) => `${i.qty}× ${i.name}`).join(", ");
      const msg = tr(
        `Created bill ${billNo} for ${finalCust} totaling ₹${grandTotal.toFixed(2)} via ${finalPayMode}. Items: ${itemDesc}.`,
        `${finalCust}-এর জন্য ${billNo} বিল তৈরি হয়েছে! মোট ₹${grandTotal.toFixed(2)} (${finalPayMode})। আইটেম: ${itemDesc}।`,
        `${finalCust} के लिए बिल ${billNo} बन गया है! कुल ₹${grandTotal.toFixed(2)} (${finalPayMode})।`
      );
      return {
        ok: true,
        title: `Bill ${billNo} • ₹${grandTotal.toFixed(2)}`,
        text: msg,
        spokenReply: msg,
        actions: [{ label: `Open & Print ${billNo}`, type: "bill", payload: newBill }]
      };
    }

    if (t === "OPEN_BILL" && cmd.billNo) {
      const target = bills.find((b) => b.billNo === cmd.billNo);
      if (target) {
        openBillInEditor(target);
        return {
          ok: true,
          title: cmd.title,
          text: cmd.replyText,
          spokenReply: cmd.replyText,
          actions: [{ label: `View ${target.billNo}`, type: "bill", payload: target }]
        };
      }
    }

    if (t === "PRINT_BILL" || t === "PRINT_CURRENT") {
      const target =
        (cmd.billNo ? bills.find((b) => b.billNo === cmd.billNo) : null) ||
        activeReceipt ||
        bills[0] ||
        null;
      const livePos = getConnectedPosDevice();
      if (!livePos) {
        const noPosMsg = tr(
          "No thermal printer connected. Please connect via USB, Internet, or Bluetooth first.",
          "কোনো থার্মাল প্রিন্টার কানেক্ট করা নেই। অনুগ্রহ করে USB, Internet বা Bluetooth প্রিন্টার কানেক্ট করুন।",
          "कोई थर्मल प्रिंटर कनेक्ट नहीं है। कृपया पहले USB, Internet या Bluetooth प्रिंटर कनेक्ट करें।"
        );
        if (target) {
          setActiveReceipt(target);
          setActiveNav("print");
        }
        return { ok: false, title: "Thermal Printer Offline", text: noPosMsg, spokenReply: noPosMsg };
      }
      if (!target) {
        const noBill = tr("No bill selected to print.", "প্রিন্ট করার মতো কোনো বিল নেই।", "प्रिंट करने के लिए कोई बिल नहीं है।");
        return { ok: false, title: "No Bill Found", text: noBill, spokenReply: noBill };
      }
      setActiveReceipt(target);
      setActiveNav("print");
      const res = await printViaConnectedPos(target, settings, "80mm");
      if (res.ok) {
        const okTxt = tr(`Printed ${target.billNo} on ${res.deviceName}.`, `${target.billNo} প্রিন্ট হয়েছে (${res.deviceName})।`, `${target.billNo} प्रिंट हो गया (${res.deviceName})।`);
        return { ok: true, title: "Printed", text: okTxt, spokenReply: okTxt };
      }
      const errTxt = res.error || "Printer error — check USB / Internet / Bluetooth.";
      return { ok: false, title: "Print Failed", text: errTxt, spokenReply: errTxt };
    }

    if (t === "ASK_ITEMS_FOR_BILL") {
      return { ok: false, title: cmd.title, text: cmd.replyText, spokenReply: cmd.replyText };
    }

    return { ok: false, spokenReply: "" };
  };

  return (
    <div className="phone-shell">
      {/* Golden Header — Animated Slide-In After Welcome */}
      <motion.header
        className="top-header no-print"
        initial={false}
        animate={barsVisible ? { y: 0, opacity: 1 } : { y: -28, opacity: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 32, delay: barsVisible ? 0.08 : 0 }}
      >
        <div className="header-top-row">
          <div className="header-left-grp">
            <div className="delivery-info">
              <span className="poumon-mini-mall-title">{settings.storeName || "পৌমন মিনি মল"}</span>
              {(() => {
                const c = weather.code ?? 0;
                let WIcon = Sun;
                let label = "Clear";
                if (c === 1 || c === 2) {
                  WIcon = CloudSun;
                  label = "Partly Cloudy";
                } else if (c === 3) {
                  WIcon = Cloud;
                  label = "Cloudy";
                } else if (c === 45 || c === 48) {
                  WIcon = CloudFog;
                  label = "Mist";
                } else if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) {
                  WIcon = CloudRain;
                  label = "Rain";
                } else if (c >= 95) {
                  WIcon = CloudLightning;
                  label = "Storm";
                }
                return (
                  <button
                    type="button"
                    className="weather-pill"
                    onClick={fetchLiveWeather}
                    title={
                      weather.updatedAt
                        ? `Kolkata Live Weather • Humidity ${weather.humidity ?? "--"}% • Updated ${weather.updatedAt} (tap to refresh)`
                        : "Kolkata Live Weather (tap to refresh)"
                    }
                  >
                    <WIcon size={12.5} strokeWidth={2.3} />
                    <span>
                      {weather.temp !== null ? `${weather.temp}°C` : "23°C"} · {label} · Kolkata
                    </span>
                  </button>
                );
              })()}
            </div>
          </div>

          <div className="header-icons">
            <motion.button
              whileTap={{ scale: 0.92 }}
              className={`wallet-btn ${cartSummary.itemCount > 0 ? "has-items" : ""}`}
              type="button"
              aria-label={
                cartSummary.itemCount > 0
                  ? `Bill Cart, ${cartSummary.itemCount} items, ${cartBadgeLabel}`
                  : `Bills & Quick Cart, ${bills.length} bills, ${cartBadgeLabel}`
              }
              title={
                cartSummary.itemCount > 0
                  ? `Bill Cart (${cartSummary.itemCount} items • ${cartBadgeLabel})`
                  : `${bills.length} Bills • ${cartBadgeLabel}`
              }
              onClick={() => setShowCartDrawer(true)}
            >
              <ShoppingCart size={18} strokeWidth={2.3} />
              <AnimatePresence mode="popLayout" initial={false}>
                {cartNotifCount > 0 && (
                  <motion.span
                    key={`${cartSummary.itemCount > 0 ? "cart" : "bills"}-${cartNotifCount}`}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 520, damping: 24 }}
                    className={`cart-notif-badge ${cartSummary.itemCount > 0 ? "is-cart" : "is-bills"}`}
                  >
                    {cartNotifCount > 99 ? "99+" : cartNotifCount}
                  </motion.span>
                )}
              </AnimatePresence>
              <span className="wallet-badge">{cartBadgeLabel}</span>
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.92 }}
              className="profile-btn poumon-ai-btn"
              type="button"
              title="Open Poumon AI Assistant"
              aria-label="Open Poumon AI Assistant"
              onClick={() => setShowStaffModal(true)}
            >
              <img src="/images/poumon-logo.jpg" alt="Poumon AI" className="poumon-btn-logo" />
              <span className="poumon-live-dot" />
            </motion.button>
          </div>
        </div>

        {/* Page-Scoped Search Bar + Live Suggestions (hidden on Profile page) */}
        {activeNav !== "profile" && (
        <div className="search-wrap" ref={searchWrapRef}>
          <div className="search-bar">
            <Search size={18} className="search-ico" />
            <input
              type="text"
              value={search}
              onFocus={() => setSearchFocused(true)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSearchFocused(false);
              }}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={searchPlaceholder}
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSearchFocused(false);
                }}
                className="clear-ico"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <AnimatePresence>
            {searchFocused && searchSuggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="search-suggest-drop"
              >
                <div className="ssd-head">
                  <span>
                    {activeNav === "home" && "Quick Add Products"}
                    {activeNav === "categories" && `Inventory Matches · A–Z (${searchSuggestions.length})`}
                    {activeNav === "bills" && `Bills & Invoices · A–Z (${searchSuggestions.length})`}
                    {activeNav === "print" && "Add Item to Current Bill"}
                    {activeNav === "reports" && "Reports & Brand Lookup"}
                  </span>
                  <button type="button" onClick={() => setSearchFocused(false)}>
                    Close
                  </button>
                </div>

                {(activeNav === "categories" || activeNav === "bills") && (
                  <div
                    className="ssd-az-bar"
                    onWheel={(e) => {
                      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                        e.currentTarget.scrollLeft += e.deltaY;
                      }
                    }}
                  >
                    {(activeNav === "bills" ? billLetters : inventoryLetters).map((ltr) => {
                      const isAct = (activeNav === "bills" ? billLetter : invLetter) === ltr;
                      return (
                        <button
                          key={ltr}
                          type="button"
                          className={`ssd-az-pill ${isAct ? "active" : ""}`}
                          onClick={() =>
                            activeNav === "bills" ? setBillLetter(ltr) : setInvLetter(ltr)
                          }
                        >
                          {ltr === "ALL" ? "All" : ltr}
                        </button>
                      );
                    })}
                  </div>
                )}

                {searchSuggestions.map((s, idx) => {
                  const prevLetter = idx > 0 ? searchSuggestions[idx - 1].letter : null;
                  const showLetterHead =
                    (activeNav === "categories" || activeNav === "bills") &&
                    s.letter &&
                    s.letter !== prevLetter;
                  return (
                    <React.Fragment key={s.id}>
                      {showLetterHead && (
                        <div className="ssd-letter-div">
                          <span>{s.letter}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        className="ssd-row"
                        onClick={s.onPick}
                      >
                        {s.img && <img src={s.img} alt="" className="ssd-thumb" />}
                        <div className="ssd-info">
                          <strong>{renderHighlightedTitle(s.title, search)}</strong>
                          <span>{s.sub}</span>
                        </div>
                        <div className="ssd-right">
                          <strong>{s.badge}</strong>
                          <small>{s.actionText}</small>
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        )}

        {/* Mall Department Tabs (Home only) */}
        {activeNav === "home" && (
          <div
            className="top-tabs"
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft += e.deltaY;
              }
            }}
          >
            {homeTabs.map((tab) => {
              const rawIcon = tab.icon || TAB_ICONS[tab.id] || TAB_ICONS.all;
              const iconSrc = LEGACY_TAB_SVG_MAP[rawIcon] || rawIcon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`top-tab ${isActive ? "active" : ""}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (activeNav === "print" || activeNav === "reports") setActiveNav("home");
                  }}
                >
                  <img src={iconSrc} alt="" className="tab-svg-icon" />
                  <span>{tab.label}</span>
                  {isActive && (
                    <motion.div
                      layoutId="activeTabLine"
                      className="tab-underline"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </motion.header>

      {/* Welcome & Image-Based Seasonal Hero Strip on Home */}
      {activeNav === "home" && ((settings.showSeasonalStrip !== false && homeSecOn("seasonal")) || (settings.showOffersStrip !== false && homeSecOn("offers"))) && (
        <motion.section
          className="welcome-section no-print"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        >
          <div className="welcome-title">✦ WELCOME TO {(settings.storeName || "POUMON MINI MALL").toUpperCase()} ✦</div>
          {settings.showSeasonalStrip !== false && homeSecOn("seasonal") && (
          <div
            className="seasonal-strip"
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft += e.deltaY;
              }
            }}
          >
            {SEASONAL_BANNERS.map((b) => (
              <motion.button
                key={b.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                className={`seasonal-card ${activeTab === b.id ? "active" : ""}`}
                style={{ background: b.bg }}
                onClick={() => setActiveTab(activeTab === b.id ? "all" : b.id)}
              >
                <div className="seasonal-text">
                  <strong style={{ color: b.accent }}>{b.title}</strong>
                  <span>{b.sub}</span>
                </div>
                <div className="seasonal-imgs">
                  <img src={b.imgs[0]} alt={b.title} loading="lazy" />
                  <img src={b.imgs[1]} alt="" loading="lazy" />
                </div>
              </motion.button>
            ))}
          </div>
          )}

          {/* Store & Company Offers Advisor Strip (synced with activeTab & Home search) */}
          {settings.showOffersStrip !== false && homeSecOn("offers") && (() => {
            const qHome = search.trim().toLowerCase();
            const visibleOffers = allOffers.filter((o) => {
              const tabOk = activeTab === "all" || o.tab === activeTab;
              if (!tabOk) return false;
              if (!qHome) return true;
              return (
                o.company.toLowerCase().includes(qHome) ||
                o.title.toLowerCase().includes(qHome) ||
                o.badge.toLowerCase().includes(qHome) ||
                o.tab.toLowerCase().includes(qHome) ||
                o.sku.toLowerCase().includes(qHome) ||
                "offer".includes(qHome) ||
                "discount".includes(qHome)
              );
            });
            if (visibleOffers.length === 0) return null;
            return (
              <div className="company-offers-wrap">
                <div className="co-head">
                  <span>
                    Store &amp; Offer Suggestions{" "}
                    {activeTab !== "all" ? `· ${activeTab.toUpperCase()}` : ""}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {activeTab !== "all" && (
                      <button type="button" onClick={() => setActiveTab("all")}>
                        All
                      </button>
                    )}
                    <button
                      type="button"
                      className="co-set-btn"
                      onClick={() => openOfferBuilderFor(products[0])}
                    >
                      + Set Offer
                    </button>
                  </div>
                </div>
                <div
                  className="co-strip"
                  onWheel={(e) => {
                    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                      e.currentTarget.scrollLeft += e.deltaY;
                    }
                  }}
                >
                  {visibleOffers.map((off) => {
                    const prod = products.find((p) => p.sku === off.sku);
                    return (
                      <div key={off.id} className={`co-card tone-${off.tone}`}>
                        <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                          <img src={prod?.image || off.img} alt={off.title} className="co-thumb" loading="lazy" />
                          <div className="co-body">
                            <div className="co-top-row">
                              <span className="co-brand">{off.company}</span>
                              <span className="co-badge">{off.badge}</span>
                            </div>
                            <strong className="co-title">{off.title}</strong>
                          </div>
                        </div>
                        <div className="co-price-row">
                          <span className="co-offer-p">₹{off.offerPrice}</span>
                          {prod && <del className="co-mrp">₹{prod.price}</del>}
                          {off.profitAfter !== null && (
                            <span className={`co-profit ${off.profitAfter >= 0 ? "ok" : "loss"}`}>
                              {off.profitAfter >= 0 ? `+₹${off.profitAfter}` : `-₹${Math.abs(off.profitAfter)}`}
                            </span>
                          )}
                        </div>
                        <div className="co-card-acts">
                          <button
                            type="button"
                            className="co-edit-mini"
                            onClick={() => openOfferBuilderFor(off.sku)}
                          >
                            Edit
                          </button>
                          {off.isCustom && (
                            <button
                              type="button"
                              className="co-del-mini"
                              title="Remove custom offer"
                              onClick={() => setCustomOffers((prev) => prev.filter((c) => c.id !== off.id))}
                            >
                              ×
                            </button>
                          )}
                          <button
                            type="button"
                            className="co-apply-mini"
                            onClick={() => handleApplyCompanyOffer(off)}
                          >
                            Apply +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </motion.section>
      )}

      {/* Main Content Area with Smooth Page Transitions */}
      <main className="main-content">
        <AnimatePresence mode="wait">
          {/* PAGE 1: HOME (BILLING DESK) */}
          {activeNav === "home" && (
            <motion.div
              key="page-home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {(() => {
                const bestsellersNode = (
                  <>
              <div className="section-head">
                <h2>{homeSecLabel("bestsellers", "Bestsellers")}</h2>
                {selectedGroup && (
                  <button type="button" className="reset-link" onClick={() => setSelectedGroup(null)}>
                    Show all
                  </button>
                )}
              </div>

              <div className="bestsellers-grid">
                {categories.map((card, idx) => {
                  const liveCount = products.filter((p) => p.group === card.id).length;
                  const countLabel = card.more && !card.more.endsWith("items") ? card.more : `${liveCount} ${liveCount === 1 ? "item" : "items"}`;
                  return (
                  <motion.button
                    key={card.id}
                    type="button"
                    className={`bestseller-card ${selectedGroup === card.id ? "selected" : ""}`}
                    onClick={() => setSelectedGroup(selectedGroup === card.id ? null : card.id)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04, duration: 0.25 }}
                    whileTap={{ scale: 0.96 }}
                  >
                    <div className="collage-box">
                      <div className="collage-grid">
                        {card.images.map((src, i) => (
                          <img key={i} src={src} alt="" loading="lazy" />
                        ))}
                      </div>
                      <span className="more-pill">{liveCount > 0 ? `${liveCount} SKUs` : countLabel}</span>
                    </div>
                    <span className="bestseller-title">{card.title}</span>
                  </motion.button>
                  );
                })}
              </div>

              <AnimatePresence>
                {selectedGroup && (() => {
                  const catObj = categories.find((c) => c.id === selectedGroup);
                  const catItems = products.filter((p) => p.group === selectedGroup);
                  if (!catObj) return null;
                  return (
                    <motion.div
                      key={`bs-box-${selectedGroup}`}
                      id="bestseller-particular-box"
                      className="bs-particular-box"
                      initial={{ opacity: 0, y: -8, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.985 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="bs-p-head">
                        <div className="bs-p-title-wrap">
                          <img
                            src={catObj.images?.[0] || "/images/chips.jpg"}
                            alt=""
                            className="bs-p-ico"
                          />
                          <div>
                            <strong>{catObj.title}</strong>
                            <span>{catItems.length} {catItems.length === 1 ? "SKU" : "SKUs"} in this category</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="bs-p-close"
                          onClick={() => setSelectedGroup(null)}
                          aria-label="Close category items"
                        >
                          <X size={14} /> Close
                        </button>
                      </div>

                      {catItems.length === 0 ? (
                        <div className="bs-p-empty">No items added to {catObj.title} yet.</div>
                      ) : (
                        <div className="bs-p-grid">
                          {catItems.map((p) => {
                            const qty = cart[p.id] || 0;
                            const gstCls =
                              p.gst === 0 ? "g0" : p.gst === 5 ? "g5" : p.gst === 12 ? "g12" : "g18";
                            return (
                              <div key={p.id} className={`bs-p-item ${qty > 0 ? "in-cart" : ""}`}>
                                <div className="bs-p-img-wrap">
                                  <img src={p.image} alt="" />
                                  <span className={`qb-gst-pill ${gstCls}`}>{p.gst}%</span>
                                </div>
                                <div className="bs-p-info">
                                  <strong>{p.name}</strong>
                                  <span>{p.sku} · {p.unit} · {p.stock ?? 0} left</span>
                                </div>
                                <div className="bs-p-foot">
                                  <div className="bs-p-price">
                                    <strong>₹{p.price}</strong>
                                    {p.mrp > p.price && <del>₹{p.mrp}</del>}
                                  </div>
                                  {qty === 0 ? (
                                    <button
                                      type="button"
                                      className="bs-p-add"
                                      onClick={() => updateQty(p.id, 1)}
                                    >
                                      ADD
                                    </button>
                                  ) : (
                                    <div className="bs-p-stepper">
                                      <button type="button" onClick={() => updateQty(p.id, -1)}>−</button>
                                      <span>{qty}</span>
                                      <button type="button" onClick={() => updateQty(p.id, 1)}>+</button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </motion.div>
                  );
                })()}
              </AnimatePresence>
                  </>
                );
                const quickBillingNode = (
                  <>
              <div className="section-head" style={{ marginTop: 20 }}>
                <div className="qb-head-left">
                  <h2>{selectedGroup ? "Category Items" : homeSecLabel("quick_billing", "Quick Billing Items")}</h2>
                  <span className="qb-count-pill">{filteredProducts.length}</span>
                </div>
              </div>

              <div
                className="qb-filter-strip"
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.currentTarget.scrollLeft += e.deltaY;
                  }
                }}
              >
                {[
                  { id: "default", label: "All Items" },
                  { id: "az", label: "A–Z" },
                  { id: "gst0", label: "0% GST" },
                  { id: "gst", label: "With GST" },
                  { id: "low", label: "Low Stock" },
                  { id: "offers", label: "Best Offers" }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`qb-filter-pill ${homeSort === opt.id ? "active" : ""}`}
                    onClick={() => setHomeSort(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {(() => {
                const lowLim = Number(settings.lowStockLimit) || 20;
                const displayProducts = filteredProducts
                  .filter((p) => {
                    if (homeSort === "gst0") return (p.gst || 0) === 0;
                    if (homeSort === "gst") return (p.gst || 0) > 0;
                    if (homeSort === "low") return (p.stock ?? 20) <= lowLim;
                    if (homeSort === "offers") return (p.mrp || p.price) > p.price;
                    return true;
                  })
                  .slice()
                  .sort((a, b) => {
                    if (homeSort === "az") return a.name.localeCompare(b.name);
                    if (homeSort === "offers") {
                      const aOff = a.mrp > a.price ? (a.mrp - a.price) / a.mrp : 0;
                      const bOff = b.mrp > b.price ? (b.mrp - b.price) / b.mrp : 0;
                      return bOff - aOff;
                    }
                    return 0;
                  });

                if (displayProducts.length === 0) {
                  return (
                    <div className="empty-box">
                      <p>No matching products found.</p>
                      <button
                        type="button"
                        className="add-pill"
                        onClick={() => {
                          setSearch("");
                          setSelectedGroup(null);
                          setActiveTab("all");
                          setHomeSort("default");
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="products-grid">
                    {displayProducts.map((item, idx) => {
                      const qty = cart[item.id] || 0;
                      const hasDisc = item.mrp > item.price;
                      const offPct = hasDisc
                        ? Math.round(((item.mrp - item.price) / item.mrp) * 100)
                        : 0;
                      const isLow = (item.stock ?? 20) <= lowLim;
                      const gstTone =
                        item.gst === 0 ? "g0" : item.gst === 5 ? "g5" : item.gst === 12 ? "g12" : "g18";

                      return (
                        <motion.div
                          layout
                          key={item.id}
                          className={`prod-card ${qty > 0 ? "in-cart" : ""}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(idx * 0.02, 0.16), duration: 0.2 }}
                        >
                          <div className="prod-img-wrap">
                            <img src={item.image} alt={item.name} className="prod-img" loading="lazy" />
                            {hasDisc && offPct > 0 && (
                              <span className="prod-off-badge">{offPct}% OFF</span>
                            )}
                            <span className={`gst-chip ${gstTone}`}>
                              {item.gst === 0 ? "0% GST" : `${item.gst}% GST`}
                            </span>
                            <span className={`prod-stock-badge ${isLow ? "low" : ""}`}>
                              {item.stock ?? 20} left
                            </span>
                          </div>

                          <div className="prod-meta-line">
                            <span>{item.sku}</span>
                            <i>·</i>
                            <span>{item.unit}</span>
                          </div>

                          <div className="prod-name">{item.name}</div>

                          <div className="prod-bottom">
                            <div className="prod-price">
                              <span className="prod-price-now">₹{item.price}</span>
                              {hasDisc && <del>₹{item.mrp}</del>}
                            </div>
                            {qty === 0 ? (
                              <motion.button
                                whileTap={{ scale: 0.9 }}
                                type="button"
                                className="add-pill"
                                onClick={() => updateQty(item.id, 1)}
                              >
                                ADD
                              </motion.button>
                            ) : (
                              <div className="qty-pill">
                                <button type="button" onClick={() => updateQty(item.id, -1)}>−</button>
                                <span>{qty}</span>
                                <button type="button" onClick={() => updateQty(item.id, 1)}>+</button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                );
              })()}
                  </>
                );
                const orderedMain = homeSectionsCfg.filter(
                  (s) =>
                    (s.id === "bestsellers" || s.id === "quick_billing" || s.custom) &&
                    s.visible !== false
                );
                const nodeMap = { bestsellers: bestsellersNode, quick_billing: quickBillingNode };
                return orderedMain.map((s) => {
                  if (!s.custom) {
                    return <React.Fragment key={s.id}>{nodeMap[s.id]}</React.Fragment>;
                  }
                  const secItems =
                    s.group && s.group !== "all"
                      ? products.filter((p) => p.group === s.group)
                      : products.slice(0, 6);
                  return (
                    <section key={s.id} className="bs-particular-box" style={{ marginTop: 16 }}>
                      <div className="bs-p-head">
                        <div className="bs-p-title-wrap">
                          <div>
                            <strong>{s.label}</strong>
                            <span>{secItems.length} {secItems.length === 1 ? "item" : "items"}</span>
                          </div>
                        </div>
                      </div>
                      {secItems.length === 0 ? (
                        <div className="bs-p-empty">No items in this container yet.</div>
                      ) : (
                        <div className="bs-p-grid">
                          {secItems.map((p) => {
                            const qty = cart[p.id] || 0;
                            const gstCls =
                              p.gst === 0 ? "g0" : p.gst === 5 ? "g5" : p.gst === 12 ? "g12" : "g18";
                            return (
                              <div key={p.id} className={`bs-p-item ${qty > 0 ? "in-cart" : ""}`}>
                                <div className="bs-p-img-wrap">
                                  <img src={p.image} alt="" />
                                  <span className={`qb-gst-pill ${gstCls}`}>{p.gst}%</span>
                                </div>
                                <div className="bs-p-info">
                                  <strong>{p.name}</strong>
                                  <span>{p.sku} · {p.unit}</span>
                                </div>
                                <div className="bs-p-foot">
                                  <div className="bs-p-price">
                                    <strong>₹{p.price}</strong>
                                    {p.mrp > p.price && <del>₹{p.mrp}</del>}
                                  </div>
                                  {qty === 0 ? (
                                    <button
                                      type="button"
                                      className="bs-p-add"
                                      onClick={() => updateQty(p.id, 1)}
                                    >
                                      ADD
                                    </button>
                                  ) : (
                                    <div className="bs-p-stepper">
                                      <button type="button" onClick={() => updateQty(p.id, -1)}>−</button>
                                      <span>{qty}</span>
                                      <button type="button" onClick={() => updateQty(p.id, 1)}>+</button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                });
              })()}
            </motion.div>
          )}

          {/* PAGE 2: SPLIT MASTER-DETAIL BILLS HUB (Walk-In, Stock-In & Online) */}
          {activeNav === "bills" && (
            <BillsHub
              bills={bills}
              stockInBills={stockInBills}
              onlineBills={onlineBills}
              products={products}
              searchQuery={search}
              onReAddBill={handleReAddBill}
              onViewPdfInvoice={(bill) => {
                openBillInEditor(bill);
              }}
              onAddStockInBill={(b) => setStockInBills((prev) => [b, ...prev])}
              onAddOnlineBill={(b) => setOnlineBills((prev) => [b, ...prev])}
              onNotify={notify}
              railConfig={billsRailCfg}
            />
          )}

          {/* PAGE 3: STORE INVENTORY, STOCK, EXPIRY & GST INFO */}
          {activeNav === "categories" && (
            <motion.div
              key="page-categories"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="stack-list"
            >
              {(() => {
                const totalUnits = products.reduce((s, p) => s + (p.stock || 0), 0);
                const gstCount = products.filter((p) => p.gst > 0).length;
                const nonGstCount = products.filter((p) => p.gst === 0).length;
                const gstPct = products.length > 0 ? Math.round((gstCount / products.length) * 100) : 0;
                const expCount = products.filter((p) => p.expiry && p.expiry.startsWith("2026-12")).length;

                return (
                  <motion.div
                    className="exec-summary-card"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="exec-top">
                      <div>
                        <span className="exec-eyebrow">Store Inventory &amp; Stock</span>
                        <div className="exec-main-stat">
                          <strong>{totalUnits.toLocaleString()} pcs</strong>
                          <span className="exec-sku-pill">{products.length} SKUs</span>
                          {expCount > 0 && (
                            <motion.span
                              className="exec-exp-pill"
                              animate={{ scale: [1, 1.06, 1] }}
                              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                            >
                              {expCount} Expiring
                            </motion.span>
                          )}
                        </div>
                      </div>

                      <div className="exec-actions">
                        <motion.button
                          whileTap={{ scale: 0.94 }}
                          type="button"
                          className="exec-add-btn"
                          onClick={() => setShowAddItemModal(true)}
                        >
                          <Plus size={14} /> Add Product
                        </motion.button>
                      </div>
                    </div>

                    <div className="exec-ratio-block">
                      <div className="exec-ratio-labels">
                        <span><i className="dot-green" /> With GST: <strong>{gstCount}</strong> ({gstPct}%)</span>
                        <span><i className="dot-gray" /> Exempt (0%): <strong>{nonGstCount}</strong> ({100 - gstPct}%)</span>
                      </div>
                      <div className="exec-ratio-track">
                        <motion.div
                          className="exec-ratio-fill"
                          initial={{ width: 0 }}
                          animate={{ width: `${gstPct}%` }}
                          transition={{ duration: 0.5, ease: "easeOut" }}
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })()}

              {/* Hybrid Split-Screen (Master-Detail) Layout */}
              <div className="split-inventory">
                {/* Left Department Rail */}
                <aside className="dept-rail" aria-label="Departments">
                  {[
                    { id: "all", title: "All", img: "/images/milk.jpg" },
                    ...categories.map((b) => ({ id: b.id, title: b.title.split(" ")[0].replace(/,+$/, ""), img: b.images?.[0] || "/images/chips.jpg" }))
                  ].map((d) => {
                    const isAct = inventoryDept === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        className={`rail-item ${isAct ? "active" : ""}`}
                        onClick={() => setInventoryDept(d.id)}
                      >
                        {isAct && (
                          <motion.span
                            layoutId="railActiveBar"
                            className="rail-active-bar"
                            transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          />
                        )}
                        <img src={d.img} alt={d.title} className="rail-img" />
                        <span className="rail-label">{d.title}</span>
                      </button>
                    );
                  })}
                </aside>

                {/* Right Inventory Detail Pane */}
                <div className="inv-detail-pane">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <div className="inv-filter-bar" style={{ flex: 1 }}>
                      {[
                        { id: "all", label: "All" },
                        { id: "gst", label: "GST" },
                        { id: "nongst", label: "No GST" },
                        { id: "expiring", label: "Exp" }
                      ].map((f) => {
                        const active = inventoryFilter === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            className={`inv-filter-pill ${active ? "active" : ""}`}
                            onClick={() => setInventoryFilter(f.id)}
                          >
                            {active && (
                              <motion.span
                                layoutId="invFilterBg"
                                className="inv-filter-bg"
                                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                              />
                            )}
                            <span className="inv-filter-txt">{f.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="view-toggle">
                      {[
                        { id: "list", icon: List, label: "List View" },
                        { id: "grid", icon: LayoutGrid, label: "Grid View" },
                        { id: "table", icon: Table2, label: "Table View" }
                      ].map((v) => {
                        const VIcon = v.icon;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            title={v.label}
                            className={`vt-btn ${inventoryView === v.id ? "active" : ""}`}
                            onClick={() => setInventoryView(v.id)}
                          >
                            <VIcon size={14} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(() => {
                    const qInv = search.trim().toLowerCase();
                    const invItems = products.filter((p) => {
                      const matchDept = inventoryDept === "all" || p.group === inventoryDept;
                      if (!matchDept) return false;
                      if (
                        qInv &&
                        !p.name.toLowerCase().includes(qInv) &&
                        !p.sku.toLowerCase().includes(qInv) &&
                        !(p.expiry || "").toLowerCase().includes(qInv)
                      ) {
                        return false;
                      }
                      if (inventoryFilter === "gst") return p.gst > 0;
                      if (inventoryFilter === "nongst") return p.gst === 0;
                      if (inventoryFilter === "expiring") return p.expiry && p.expiry.startsWith("2026-12");
                      return true;
                    });

                    if (invItems.length === 0) {
                      return (
                        <div className="empty-box">
                          <p>No items match this filter.</p>
                        </div>
                      );
                    }

                    if (inventoryView === "table") {
                      return (
                        <motion.div
                          key="inv-table"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="inv-table-wrap"
                        >
                          <table className="inv-table">
                            <thead>
                              <tr>
                                <th>Item</th>
                                <th>Stock</th>
                                <th>Exp</th>
                                <th>GST</th>
                                <th>₹</th>
                                <th></th>
                              </tr>
                            </thead>
                            <tbody>
                              {invItems.map((p) => {
                                const isLow = (p.stock ?? 20) <= (Number(settings.lowStockLimit) || 20);
                                const isArm = confirmDeleteProdId === p.id;
                                return (
                                  <tr key={p.id}>
                                    <td>
                                      <strong>{p.name}</strong>
                                      <small>{p.sku}</small>
                                    </td>
                                    <td className={isLow ? "txt-red" : "txt-green"}>{p.stock ?? 20}</td>
                                    <td>{p.expiry || "N/A"}</td>
                                    <td>{p.gst > 0 ? `${p.gst}%` : "0%"}</td>
                                    <td><strong>₹{p.price}</strong></td>
                                    <td>
                                      <button
                                        type="button"
                                        className={`inv-del-btn ${isArm ? "confirm" : ""}`}
                                        title={isArm ? "Tap again to delete" : `Remove ${p.name}`}
                                        onClick={() => handleDeleteProduct(p.id)}
                                      >
                                        {isArm ? "Sure?" : <Trash2 size={12} />}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </motion.div>
                      );
                    }

                    if (inventoryView === "grid") {
                      return (
                        <motion.div
                          key="inv-grid"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="inv-grid-2col"
                        >
                          {invItems.map((p) => {
                            const isLow = (p.stock ?? 20) <= (Number(settings.lowStockLimit) || 20);
                            const isArm = confirmDeleteProdId === p.id;
                            return (
                              <div key={p.id} className="inv-grid-card">
                                <div className="inv-grid-top">
                                  <img src={p.image} alt="" loading="lazy" />
                                  <span className={`inv-status ${isLow ? "status-low" : "status-ok"}`}>
                                    {p.stock ?? 20}
                                  </span>
                                </div>
                                <strong className="inv-grid-name">{p.name}</strong>
                                <span className="inv-grid-meta">Exp: {p.expiry || "N/A"}</span>
                                <div className="inv-grid-foot">
                                  <strong>₹{p.price}</strong>
                                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                    <span className={`inv-chip ${p.gst > 0 ? "chip-green" : "chip-neutral"}`}>
                                      {p.gst > 0 ? `${p.gst}%` : "0%"}
                                    </span>
                                    <button
                                      type="button"
                                      className={`inv-del-btn ${isArm ? "confirm" : ""}`}
                                      title={isArm ? "Tap again to delete" : `Remove ${p.name}`}
                                      onClick={() => handleDeleteProduct(p.id)}
                                    >
                                      {isArm ? "Sure?" : <Trash2 size={11} />}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </motion.div>
                      );
                    }

                    return (
                      <div className="inv-list">
                        {invItems.map((p, idx) => {
                          const isLow = (p.stock ?? 20) <= (Number(settings.lowStockLimit) || 20);
                          const isExpiring = p.expiry && p.expiry.startsWith("2026-12");
                          return (
                            <motion.div
                              layout
                              key={p.id}
                              className="inv-item-card"
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: Math.min(idx * 0.025, 0.2), duration: 0.22 }}
                            >
                              <img src={p.image} alt={p.name} className="inv-thumb" loading="lazy" />
                              <div className="inv-details">
                                <div className="inv-title-row">
                                  <strong>{p.name}</strong>
                                </div>
                                <div className="inv-meta-chips">
                                  <span className={`inv-chip ${isLow ? "chip-red" : "chip-neutral"}`}>
                                    {p.stock ?? 20} pcs
                                  </span>
                                  <span className={`inv-chip ${isExpiring ? "chip-amber" : "chip-neutral"}`}>
                                    {p.expiry || "N/A"}
                                  </span>
                                  <span className={`inv-chip ${p.gst > 0 ? "chip-green" : "chip-neutral"}`}>
                                    {p.gst > 0 ? `GST ${p.gst}%` : "No GST"}
                                  </span>
                                  {Array.isArray(p.batches) && p.batches.length > 1 && (
                                    <span className="inv-chip chip-batch">
                                      {p.batches.length} Batches
                                    </span>
                                  )}
                                </div>
                                {Array.isArray(p.batches) && p.batches.length > 1 && (
                                  <div className="inv-batch-strip">
                                    {normalizeBatches(p).map((b, bi) => (
                                      <span key={b.id || bi} className={`inv-batch-pill ${bi === 0 ? "soon" : ""}`}>
                                        <strong>{b.qty} pcs</strong> · {b.expiry}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div className="inv-price-col">
                                <strong className="inv-sell">₹{p.price}</strong>
                                <span className="inv-cost">Cost ₹{p.cost}</span>
                                <div className="inv-row-acts">
                                  <span className={`inv-status ${isLow ? "status-low" : "status-ok"}`}>
                                    {isLow ? "Low" : "OK"}
                                  </span>
                                  <button
                                    type="button"
                                    className={`inv-del-btn ${confirmDeleteProdId === p.id ? "confirm" : ""}`}
                                    title={confirmDeleteProdId === p.id ? "Tap again to delete" : `Remove ${p.name}`}
                                    onClick={() => handleDeleteProduct(p.id)}
                                  >
                                    {confirmDeleteProdId === p.id ? "Sure?" : <Trash2 size={12} />}
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </motion.div>
          )}

          {/* PAGE 4: COMBINED CART EDITOR + AUTO-GENERATED LIVE PDF TAX INVOICE */}
          {activeNav === "print" && (() => {
            const livePreviewBill =
              cartSummary.itemCount > 0
                ? {
                    billNo: editingBill?.billNo || `${settings.invoicePrefix || "PM-2026-"}${String(105 + bills.length).padStart(4, "0")}`,
                    date: editingBill?.date || `Today, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                    customer: customerName.trim() || "Walk-in Customer",
                    phone: customerPhone.trim(),
                    paymentMode,
                    discountMode,
                    discountAmount: cartSummary.discountAmount,
                    discountPercent: cartSummary.effectiveDiscountPercent,
                    subtotal: cartSummary.subtotal,
                    gstTotal: cartSummary.gstTotal,
                    grandTotal: cartSummary.grandTotal,
                    isLiveDraft: true,
                    isEditingSaved: Boolean(editingBill),
                    items: cartSummary.lineItems.map((it) => ({
                      id: it.id,
                      name: it.name,
                      qty: it.qty,
                      price: it.price,
                      gst: it.gst
                    }))
                  }
                : receiptToShow;

            const handleLoadInvoiceIntoCart = () => {
              if (!receiptToShow || cartSummary.itemCount > 0) return;
              openBillInEditor(receiptToShow);
            };

            return (
              <motion.div
                key="page-print"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="stack-list"
              >
                {/* TOP: FULL CART EDITOR (always visible when items in cart; tap invoice below to open) */}
                {cartSummary.itemCount > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="billing-card no-print"
                  >
                    <div className="section-head" style={{ marginBottom: 2 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", minWidth: 0 }}>
                        <h2 style={{ fontSize: 16 }}>Cart ({cartSummary.itemCount} items)</h2>
                        {editingBill && (
                          <span className="editing-bill-chip">{editingBill.billNo}</span>
                        )}
                      </div>
                      <div className="cart-head-actions">
                        <motion.button
                          whileTap={{ scale: 0.93 }}
                          type="button"
                          className="scan-barcode-btn"
                          title="Scan barcode to add item to cart"
                          onClick={() => {
                            setScannerTarget("cart");
                            setManualBarcode("");
                            setShowScanner(true);
                          }}
                        >
                          <img src="/icons/barcode.svg?v=2" alt="" className="scan-ico-img" /> Scan
                        </motion.button>
                        <button
                          type="button"
                          className="clear-cart-link"
                          onClick={() => {
                            setCart({});
                            setEditingBill(null);
                            setActiveReceipt(null);
                            setCartCleared(true);
                            setDiscountPercent(0);
                            setFlatDiscount("");
                            setDiscountMode("pct");
                            setCustomerName("Walk-in Customer");
                            setCustomerPhone("");
                            setInlineScanCode("");
                          }}
                        >
                          <Trash2 size={13} /> Clear
                        </button>
                      </div>
                    </div>

                    {/* Inline USB / Quick SKU Scanner Bar */}
                    <form
                      className="cart-scan-bar"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!inlineScanCode.trim()) return;
                        if (applyScannedBarcode(inlineScanCode, "cart")) {
                          setInlineScanCode("");
                        }
                      }}
                    >
                      <img src="/icons/barcode.svg?v=2" alt="" className="scan-ico-img cart-scan-icon" />
                      <input
                        type="text"
                        placeholder="Scan barcode or type SKU (e.g. PM-101)..."
                        value={inlineScanCode}
                        onChange={(e) => setInlineScanCode(e.target.value)}
                      />
                      <button type="submit" className="cart-scan-add-btn">
                        Add
                      </button>
                    </form>

                    <div className="cart-lines">
                      {cartSummary.lineItems.map((it) => (
                        <div key={it.id} className="cart-line-row">
                          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            <img src={it.image} alt={it.name} style={{ width: 34, height: 34, borderRadius: 7, objectFit: "cover", flexShrink: 0 }} />
                            <div style={{ minWidth: 0 }}>
                              <strong style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.name}</strong>
                              <span>₹{it.price} × {it.qty} (GST {it.gst}%)</span>
                            </div>
                          </div>
                          <div className="qty-pill">
                            <button type="button" onClick={() => updateQty(it.id, -1)}>−</button>
                            <span>{it.qty}</span>
                            <button type="button" onClick={() => updateQty(it.id, 1)}>+</button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bill-inputs">
                      <input
                        type="text"
                        placeholder="Customer Name (optional)"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                      />
                      <input
                        type="tel"
                        placeholder="Phone Number (optional)"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                      />
                    </div>

                    <div className="bill-controls-row">
                      <div className="seg-group" style={{ width: "100%" }}>
                        {["UPI", "Cash"].map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            style={{ flex: 1 }}
                            className={`seg-btn ${paymentMode === mode ? "active" : ""}`}
                            onClick={() => setPaymentMode(mode)}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Professional Discount Options (% & Flat ₹) */}
                    <div className="cart-disc-box">
                      <div className="cart-disc-head">
                        <div className="cart-disc-title">
                          <Tag size={12} />
                          <span>DISCOUNT</span>
                          {cartSummary.discountAmount > 0 && (
                            <span className="cart-disc-saved">
                              -₹{cartSummary.discountAmount.toFixed(2)} saved
                            </span>
                          )}
                        </div>
                        <div className="cart-disc-mode">
                          <button
                            type="button"
                            className={discountMode === "pct" ? "active" : ""}
                            onClick={() => {
                              setDiscountMode("pct");
                              setFlatDiscount("");
                            }}
                          >
                            %
                          </button>
                          <button
                            type="button"
                            className={discountMode === "flat" ? "active" : ""}
                            onClick={() => {
                              setDiscountMode("flat");
                              setDiscountPercent(0);
                            }}
                          >
                            ₹
                          </button>
                        </div>
                      </div>

                      <div className="cart-disc-pills">
                        {(discountMode === "pct" ? [0, 5, 10, 15, 20] : [0, 20, 50, 100, 200]).map((val) => {
                          const isActive =
                            discountMode === "pct"
                              ? Number(discountPercent) === val
                              : (flatDiscount === "" ? 0 : Number(flatDiscount)) === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              className={`cart-disc-pill ${isActive ? "active" : ""}`}
                              onClick={() => {
                                if (discountMode === "pct") setDiscountPercent(val);
                                else setFlatDiscount(val === 0 ? "" : String(val));
                              }}
                            >
                              {discountMode === "pct" ? `${val}%` : `₹${val}`}
                            </button>
                          );
                        })}
                      </div>

                      <div className="cart-disc-custom-row">
                        <div className="cart-disc-input-wrap">
                          <span className="cart-disc-prefix">{discountMode === "pct" ? "%" : "₹"}</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            max={discountMode === "pct" ? 100 : cartSummary.subtotal}
                            placeholder={discountMode === "pct" ? "Custom %" : "Custom ₹ amount"}
                            value={discountMode === "pct" ? (discountPercent || "") : flatDiscount}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (discountMode === "pct") {
                                setDiscountPercent(v === "" ? 0 : Math.min(100, Math.max(0, Number(v))));
                              } else {
                                if (v === "") setFlatDiscount("");
                                else setFlatDiscount(String(Math.min(cartSummary.subtotal, Math.max(0, Number(v)))));
                              }
                            }}
                          />
                        </div>
                        <span className="cart-disc-meta">
                          {cartSummary.discountAmount > 0
                            ? `${cartSummary.effectiveDiscountPercent.toFixed(1)}% off ₹${cartSummary.subtotal.toFixed(2)}`
                            : `On ₹${cartSummary.subtotal.toFixed(2)}`}
                        </span>
                        {cartSummary.discountAmount > 0 && (
                          <button
                            type="button"
                            className="cart-disc-reset"
                            onClick={() => {
                              setDiscountPercent(0);
                              setFlatDiscount("");
                            }}
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="cart-mini-totals">
                      <span>Sub ₹{cartSummary.subtotal.toFixed(2)}</span>
                      {cartSummary.discountAmount > 0 && (
                        <span className="mini-disc">Disc −₹{cartSummary.discountAmount.toFixed(2)}</span>
                      )}
                      <span>GST ₹{cartSummary.gstTotal.toFixed(2)}</span>
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      className="generate-bill-btn"
                      onClick={handleGenerateBill}
                    >
                      <CheckCircle2 size={18} />{" "}
                      {editingBill
                        ? `Update ${editingBill.billNo} (₹${cartSummary.grandTotal.toFixed(2)})`
                        : `Save Final Bill (₹${cartSummary.grandTotal.toFixed(2)})`}
                    </motion.button>
                  </motion.div>
                )}

                {/* BOTTOM: STITCH THERMAL / A4 TAX INVOICE (tap saved receipt to edit in Cart) */}
                {livePreviewBill ? (
                  <ThermalReceipt
                    bill={livePreviewBill}
                    settings={settings}
                    onEditBill={() => {
                      if (!livePreviewBill.isLiveDraft) handleLoadInvoiceIntoCart();
                    }}
                    onNextBill={() => {
                      setCart({});
                      setEditingBill(null);
                      setActiveReceipt(null);
                      setCartCleared(true);
                      setDiscountPercent(Number(settings.defaultDiscount) || 0);
                      setFlatDiscount("");
                      setDiscountMode("pct");
                      setCustomerName("Walk-in Customer");
                      setCustomerPhone("");
                      setActiveNav("home");
                    }}
                  />
                ) : (
                  <div className="empty-box" style={{ marginTop: 18 }}>
                    <p className="empty-box-title">Bill cleared</p>
                    <p className="empty-box-sub">
                      Cart &amp; invoice preview are empty. Add items to start a new bill.
                    </p>
                    <button
                      type="button"
                      className="add-pill"
                      onClick={() => {
                        setCartCleared(false);
                        setActiveNav("home");
                      }}
                    >
                      + Add Items
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })()}

          {/* PAGE 5: FULL EXECUTIVE BENTO REPORTS & ANALYTICS */}
          {activeNav === "reports" && (
            <ReportsDashboard
              analytics={analytics}
              bills={bills}
              products={products}
              onExportCSV={handleExportCSV}
              onNotify={notify}
              externalSearchFocus={reportFocus}
              categories={categories}
              settings={settings}
              sectionsConfig={reportSectionsCfg}
            />
          )}

          {/* PAGE 5: PROFILE & ALL SETTINGS (Full Page View) */}
          {activeNav === "profile" && (
            <SettingsSidebar
              asPage
              isOpen={true}
              onClose={() => setActiveNav("home")}
              settings={settings}
              onUpdateSettings={(next) => {
                setSettings(next);
                if (next.defaultPayment !== settings.defaultPayment && cartSummary.itemCount === 0) {
                  setPaymentMode(next.defaultPayment);
                }
                if (Number(next.defaultGst) !== Number(settings.defaultGst)) {
                  setNewItem((prev) => ({ ...prev, gst: Number(next.defaultGst) }));
                }
              }}
              onResetSettings={() => {
                setSettings(DEFAULT_SETTINGS);
                localStorage.removeItem("poumon_settings");
                setPaymentMode(DEFAULT_SETTINGS.defaultPayment);
                setDiscountPercent(DEFAULT_SETTINGS.defaultDiscount);
                setNewItem((prev) => ({ ...prev, gst: DEFAULT_SETTINGS.defaultGst }));
              }}
              onResetShiftData={() => {
                localStorage.removeItem("poumon_bills");
                localStorage.removeItem("poumon_stockin_bills");
                localStorage.removeItem("poumon_online_bills");
                setBills(INITIAL_BILLS);
                setStockInBills(INITIAL_STOCK_IN_BILLS);
                setOnlineBills(INITIAL_ONLINE_BILLS);
              }}
              onExportBackup={(fmt) => {
                const todayIso = new Date().toISOString().slice(0, 10);
                let shortcutsData = [];
                try { shortcutsData = JSON.parse(localStorage.getItem("poumon_shortcuts") || "[]"); } catch { shortcutsData = []; }
                const fullSnapshot = {
                  app: "Poumon Mini Mall Retail POS",
                  version: "2.6",
                  exportedAt: new Date().toISOString(),
                  summary: {
                    products: products.length,
                    walkInBills: bills.length,
                    stockInBills: stockInBills.length,
                    onlineBills: onlineBills.length,
                    categories: categories.length,
                    homeTabs: homeTabs.length,
                    customOffers: customOffers.length,
                    totalIncome: Math.round(analytics.totalIncome || 0),
                    totalGst: Number((analytics.totalGst || 0).toFixed(2)),
                    netProfit: Math.round(analytics.netProfit || 0)
                  },
                  settings, products, bills, stockInBills, onlineBills,
                  categories, homeTabs, customOffers, billsRailCfg, reportSectionsCfg,
                  shortcuts: shortcutsData
                };
                try { localStorage.setItem("poumon_last_backup_at", new Date().toLocaleString()); } catch {}
                if (fmt === "json") {
                  triggerSqliteFileBackup();
                  saveTextExport(
                    JSON.stringify(fullSnapshot, null, 2),
                    `poumon-full-db-backup-${todayIso}.json`,
                    "application/json;charset=utf-8",
                    true
                  );
                  return fullSnapshot;
                }
                return fullSnapshot;
              }}
              onGetFullBackup={() => {
                let shortcutsData = [];
                try { shortcutsData = JSON.parse(localStorage.getItem("poumon_shortcuts") || "[]"); } catch { shortcutsData = []; }
                return {
                  app: "Poumon Mini Mall Retail POS",
                  version: "2.6",
                  exportedAt: new Date().toISOString(),
                  summary: {
                    products: products.length,
                    walkInBills: bills.length,
                    stockInBills: stockInBills.length,
                    onlineBills: onlineBills.length,
                    categories: categories.length,
                    homeTabs: homeTabs.length,
                    customOffers: customOffers.length,
                    totalIncome: Math.round(analytics.totalIncome || 0),
                    totalGst: Number((analytics.totalGst || 0).toFixed(2)),
                    netProfit: Math.round(analytics.netProfit || 0)
                  },
                  settings, products, bills, stockInBills, onlineBills,
                  categories, homeTabs, customOffers, billsRailCfg, reportSectionsCfg,
                  shortcuts: shortcutsData
                };
              }}
              onImportFullBackup={(jsonText) => {
                try {
                  const snap = JSON.parse(jsonText);
                  if (!snap || typeof snap !== "object") return false;
                  if (Array.isArray(snap.products)) setProducts(snap.products);
                  if (Array.isArray(snap.bills)) setBills(snap.bills);
                  if (Array.isArray(snap.stockInBills)) setStockInBills(snap.stockInBills);
                  if (Array.isArray(snap.onlineBills)) setOnlineBills(snap.onlineBills);
                  if (Array.isArray(snap.categories) && snap.categories.length > 0) setCategories(snap.categories);
                  if (Array.isArray(snap.homeTabs) && snap.homeTabs.length > 0) setHomeTabs(snap.homeTabs);
                  if (Array.isArray(snap.customOffers)) setCustomOffers(snap.customOffers);
                  if (Array.isArray(snap.billsRailCfg) && snap.billsRailCfg.length > 0) setBillsRailCfg(snap.billsRailCfg);
                  if (Array.isArray(snap.reportSectionsCfg) && snap.reportSectionsCfg.length > 0) setReportSectionsCfg(snap.reportSectionsCfg);
                  if (snap.settings && typeof snap.settings === "object") {
                    setSettings({ ...DEFAULT_SETTINGS, ...snap.settings });
                  }
                  if (Array.isArray(snap.shortcuts) && snap.shortcuts.length > 0) {
                    localStorage.setItem("poumon_shortcuts", JSON.stringify(snap.shortcuts));
                  }
                  return true;
                } catch {
                  return false;
                }
              }}
              onNavigate={(nav) => setActiveNav(nav)}
              onOpenOfferBuilder={() => openOfferBuilderFor(products[0])}
              onOpenAddProduct={() => {
                setNewItem((prev) => ({ ...prev, gst: Number(settings.defaultGst ?? 5) }));
                setShowAddItemModal(true);
              }}
              onOpenShiftDesk={() => setShowStaffModal(true)}
              stats={{
                skuCount: products.length,
                billCount: analytics.billCount,
                totalIncome: analytics.totalIncome
              }}
              categories={categories}
              products={products}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              onUpdateCategory={handleUpdateCategory}
              onReorderCategories={setCategories}
              onResetCategories={handleResetCategories}
              homeTabs={homeTabs}
              onAddHomeTab={handleAddHomeTab}
              onDeleteHomeTab={handleDeleteHomeTab}
              onResetHomeTabs={handleResetHomeTabs}
              billsRailCfg={billsRailCfg}
              onUpdateBillsRail={setBillsRailCfg}
              onResetBillsRail={() => {
                setBillsRailCfg(DEFAULT_BILLS_RAIL);
                localStorage.removeItem("poumon_bills_tabs_cfg");
              }}
              reportSectionsCfg={reportSectionsCfg}
              onUpdateReportSections={setReportSectionsCfg}
              onResetReportSections={() => {
                setReportSectionsCfg(DEFAULT_REPORT_SECTIONS);
                localStorage.removeItem("poumon_report_sections_cfg");
              }}
              homeSectionsCfg={homeSectionsCfg}
              onUpdateHomeSections={setHomeSectionsCfg}
              onResetHomeSections={() => {
                setHomeSectionsCfg(DEFAULT_HOME_SECTIONS);
                localStorage.removeItem("poumon_home_sections_cfg");
              }}
              sqliteStatus={sqliteStatus}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Floating Cart Bar (when items in cart and not already on Print page) */}
      <AnimatePresence>
        {cartSummary.itemCount > 0 && activeNav !== "print" && (
          <motion.div
            className="floating-cart no-print"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
          >
            <div>
              <div className="fc-count">{cartSummary.itemCount} {cartSummary.itemCount === 1 ? "item" : "items"} • Incl. GST</div>
              <div className="fc-total">₹{cartSummary.grandTotal.toFixed(2)}</div>
            </div>
            <button type="button" className="fc-btn" onClick={() => setActiveNav("print")}>
              Generate Bill →
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation Bar — Smooth Slide-Up Reveal After Welcome & 60/120fps Spring Indicator */}
      <motion.nav
        className="bottom-nav no-print"
        initial={false}
        animate={barsVisible ? { y: 0, opacity: 1 } : { y: 92, opacity: 0 }}
        transition={{ type: "spring", stiffness: 340, damping: 30, delay: barsVisible ? 0.14 : 0 }}
      >
        {[
          { id: "home", label: "Home", Icon: Home },
          { id: "categories", label: "Categories", Icon: LayoutGrid },
          { id: "bills", label: "Bills", Icon: Receipt, badge: totalBillsCount },
          { id: "reports", label: "Reports", Icon: BarChart3 },
          { id: "profile", label: "Profile", Icon: User }
        ].map(({ id, label, Icon, badge }) => {
          const isActive = activeNav === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.88 }}
              transition={{ type: "spring", stiffness: 560, damping: 28 }}
              className={`bn-item ${isActive ? "active" : ""}`}
              onClick={() => setActiveNav(id)}
            >
              {isActive && (
                <motion.span
                  layoutId="bnActivePill"
                  className="bn-active-pill"
                  transition={{ type: "spring", stiffness: 480, damping: 34, mass: 0.7 }}
                />
              )}
              <span className="bn-icon-wrap">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                {badge > 0 && (
                  <motion.span
                    key={badge}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 24 }}
                    className="bn-notif-badge"
                  >
                    {badge > 99 ? "99+" : badge}
                  </motion.span>
                )}
              </span>
              <span className="bn-lbl">{label}</span>
            </motion.button>
          );
        })}
      </motion.nav>

      {/* Cart-Style Bill Drawer (opens from top Wallet icon) */}
      <AnimatePresence>
        {showCartDrawer && (
          <motion.div
            className="sheet-overlay no-print"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCartDrawer(false)}
          >
            <motion.div
              className="bottom-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-header">
                <div className="sheet-handle" />
                <div className="modal-head" style={{ marginBottom: 4 }}>
                  <div className="sheet-title-wrap">
                    <div className="sheet-title-icon" style={{ background: "#ecfdf5", color: "#0c831f" }}>
                      <ShoppingCart size={18} strokeWidth={2.3} />
                    </div>
                    <div>
                      <h3 className="sheet-title">
                        {cartSummary.itemCount > 0 ? `Bill Cart (${cartSummary.itemCount} items)` : "Bills & Quick Cart"}
                      </h3>
                      <span className="sheet-subtitle">
                        {cartSummary.itemCount > 0
                          ? "Review items before opening bill invoice"
                          : `Today's Sales: ₹${analytics.totalIncome.toLocaleString("en-IN")} (${bills.length} bills)`}
                      </span>
                    </div>
                  </div>
                  <button type="button" className="sheet-close" onClick={() => setShowCartDrawer(false)}>
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="sheet-scroll-body">
                {cartSummary.itemCount > 0 && (
                  <div className="cart-drawer-list" style={{ marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                      <p className="cd-section-label" style={{ marginBottom: 0 }}>
                        Active Cart ({cartSummary.itemCount} {cartSummary.itemCount === 1 ? "item" : "items"})
                      </p>
                      <button
                        type="button"
                        className="clear-cart-link"
                        onClick={() => {
                          setCart({});
                          setEditingBill(null);
                          setActiveReceipt(null);
                          setCartCleared(true);
                          setDiscountPercent(0);
                          setFlatDiscount("");
                          setDiscountMode("pct");
                          setCustomerName("Walk-in Customer");
                          setCustomerPhone("");
                          setInlineScanCode("");
                          setShowCartDrawer(false);
                        }}
                      >
                        <Trash2 size={12} /> Clear
                      </button>
                    </div>
                    {cartSummary.lineItems.map((it) => (
                      <div key={it.id} className="cd-row">
                        <img src={it.image} alt={it.name} className="cd-img" />
                        <div className="cd-info">
                          <strong>{it.name}</strong>
                          <span>₹{it.price} • {it.gst > 0 ? `${it.gst}% GST` : "No GST"}</span>
                        </div>
                        <div className="qty-pill">
                          <button type="button" onClick={() => updateQty(it.id, -1)}>−</button>
                          <span>{it.qty}</span>
                          <button type="button" onClick={() => updateQty(it.id, 1)}>+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="cart-drawer-list">
                  <div className="cd-bills-head">
                    <p className="cd-section-label" style={{ marginBottom: 0 }}>
                      {cartSummary.itemCount > 0
                        ? `Recent Bills (${bills.length}) — tap to load items & print:`
                        : `Recent Bills (${bills.length}) — tap a bill to view items & print:`}
                    </p>
                    {bills.length > 0 && (
                      <button
                        type="button"
                        className={`clear-cart-link cd-clear-all-btn ${confirmClearAllBills ? "is-confirm" : ""}`}
                        onClick={handleClearAllRecentBills}
                      >
                        <Trash2 size={11} /> {confirmClearAllBills ? "Sure?" : "Clear All"}
                      </button>
                    )}
                  </div>
                  {bills.length === 0 ? (
                    <div className="cd-bill-empty">No recent bills</div>
                  ) : (
                    bills.map((b) => {
                      const isArm = confirmDeleteBillNo === b.billNo;
                      return (
                        <div
                          key={b.billNo}
                          className={`cd-bill-row ${editingBill?.billNo === b.billNo ? "active-bill" : ""}`}
                        >
                          <button
                            type="button"
                            className="cd-bill-btn"
                            onClick={() => openBillInEditor(b)}
                          >
                            <div style={{ minWidth: 0 }}>
                              <strong>{b.billNo} • {b.customer}</strong>
                              <span>{b.date} • {(b.items || []).length} items • {b.paymentMode}</span>
                            </div>
                            <strong className="cd-bill-amt">₹{b.grandTotal.toFixed(2)} →</strong>
                          </button>
                          <button
                            type="button"
                            className={`cd-bill-del ${isArm ? "confirm" : ""}`}
                            title={isArm ? `Tap again to remove ${b.billNo}` : `Remove ${b.billNo}`}
                            aria-label={`Remove bill ${b.billNo}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteBill(b.billNo);
                            }}
                          >
                            {isArm ? "Sure?" : <Trash2 size={13} />}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="sheet-footer">
                {cartSummary.itemCount > 0 ? (
                  <>
                    <div className="ledger-profit-strip">
                      <div><span>Subtotal</span><strong>₹{cartSummary.subtotal.toFixed(2)}</strong></div>
                      <div><span>GST</span><strong>₹{cartSummary.gstTotal.toFixed(2)}</strong></div>
                      <div><span>Total</span><strong>₹{cartSummary.grandTotal.toFixed(2)}</strong></div>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      className="glow-save-btn"
                      onClick={() => {
                        setShowCartDrawer(false);
                        setActiveNav("print");
                      }}
                    >
                      Proceed to Bill Page →
                    </motion.button>
                  </>
                ) : (
                  <div className="two-col">
                    <button
                      type="button"
                      className="outline-full-btn"
                      onClick={() => {
                        setShowCartDrawer(false);
                        setActiveNav("home");
                      }}
                    >
                      + Add Items
                    </button>
                    <button
                      type="button"
                      className="glow-save-btn"
                      style={{ padding: "10px" }}
                      onClick={() => {
                        if (bills[0]) openBillInEditor(bills[0]);
                        else {
                          setShowCartDrawer(false);
                          setActiveNav("print");
                        }
                      }}
                    >
                      Open Bill Page →
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Staff Shift Details & Live AI Store Assistant Chatbot */}
      <StaffChatbotModal
        isOpen={showStaffModal}
        onClose={() => setShowStaffModal(false)}
        products={products}
        bills={bills}
        stockInBills={stockInBills}
        onlineBills={onlineBills}
        analytics={analytics}
        cartSummary={cartSummary}
        onOpenBill={(bill) => openBillInEditor(bill)}
        onAddToCart={(prod) => updateQty(prod.id, 1)}
        onNavigate={(nav) => setActiveNav(nav)}
        onExecuteAiAction={handleAiAppCommand}
        onResetShiftData={() => {
          localStorage.removeItem("poumon_bills");
          localStorage.removeItem("poumon_stockin_bills");
          localStorage.removeItem("poumon_online_bills");
          setBills(INITIAL_BILLS);
          setStockInBills(INITIAL_STOCK_IN_BILLS);
          setOnlineBills(INITIAL_ONLINE_BILLS);
        }}
        settings={settings}
        categories={categories}
        offers={allOffers}
      />

      {/* Add Custom Item Bottom Sheet Drawer */}
      <AnimatePresence>
        {showAddItemModal && (
          <motion.div
            className="sheet-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddItemModal(false)}
          >
            <motion.form
              className="bottom-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddCustomProduct}
            >
              <div className="sheet-header">
                <div className="sheet-handle" />
                <div className="modal-head" style={{ marginBottom: 4 }}>
                  <div className="sheet-title-wrap">
                    <div className="sheet-title-icon">
                      <img src="/icons/add-item.svg" alt="" className="nav-svg-icon" />
                    </div>
                    <div>
                      <h3 className="sheet-title">Add New Mall Item</h3>
                      <span className="sheet-subtitle">Stock, pricing &amp; GST ledger</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <motion.button
                      whileTap={{ scale: 0.93 }}
                      type="button"
                      className="scan-barcode-btn"
                      title="Open Camera / USB Barcode Scanner"
                      onClick={() => {
                        setScannerTarget("product");
                        setManualBarcode("");
                        setShowScanner(true);
                      }}
                    >
                      <img src="/icons/barcode.svg?v=2" alt="" className="scan-ico-img" /> Scan
                    </motion.button>
                    <button type="button" className="sheet-close" onClick={() => setShowAddItemModal(false)}>
                      <X size={18} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="sheet-scroll-body aim-body">
                {/* CARD 1: Identity & Live Auto Photo */}
                <motion.div
                  className="aim-card aim-tone-blue"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.03, duration: 0.22 }}
                >
                  <div className="aim-card-grid-2">
                    <div className="aim-field">
                      <label>Item Name *</label>
                      <input
                        required
                        placeholder="e.g. Amul Paneer 200g"
                        value={newItem.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          nameIsManualRef.current = Boolean(val.trim());
                          setNewItem({ ...newItem, name: val });
                        }}
                      />
                    </div>
                    <div className="aim-field">
                      <label>Barcode / SKU</label>
                      <input
                        placeholder="Auto or Scan"
                        value={newItem.sku}
                        onChange={(e) => {
                          const val = e.target.value;
                          skuIsManualRef.current = Boolean(val.trim());
                          setNewItem({ ...newItem, sku: val });
                        }}
                      />
                    </div>
                  </div>

                  {(() => {
                    const previewMatch = matchLocalProductImage(newItem.name, newItem.group, categories);
                    const previewSrc = newItem.image?.trim() || previewMatch.url;
                    const badgeTxt = imgLookupLoading
                      ? "Searching..."
                      : newItem.image?.trim()
                        ? imgSourceLabel || "Custom"
                        : newItem.name.trim()
                          ? previewMatch.label
                          : "Auto";
                    const showUrlVal =
                      imgIsManualRef.current && !newItem.image?.startsWith("data:")
                        ? newItem.image || ""
                        : "";
                    return (
                      <>
                        <div className={`img-picker-row aim-photo-bar ${imgLookupLoading ? "is-loading" : ""}`}>
                          <div className={`img-picker-thumb aim-thumb ${imgLookupLoading ? "pulse" : ""}`}>
                            <img
                              src={previewSrc}
                              alt=""
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = previewMatch.url;
                              }}
                            />
                            {newItem.image?.trim() && imgIsManualRef.current && (
                              <button
                                type="button"
                                className="img-thumb-clear"
                                title="Clear image (use auto)"
                                onClick={() => {
                                  imgIsManualRef.current = false;
                                  const autoFirst = imgCandidates[0];
                                  setNewItem({ ...newItem, image: autoFirst ? autoFirst.url : "" });
                                  setImgSourceLabel(autoFirst ? autoFirst.label : "");
                                }}
                              >
                                <X size={10} />
                              </button>
                            )}
                          </div>
                          <div className="img-picker-controls">
                            <div className="img-picker-top">
                              <span className="img-picker-lbl">
                                <ImageIcon size={11} /> Product Photo
                              </span>
                            </div>
                            <input
                              type="text"
                              className="img-url-input"
                              placeholder="Auto by name/barcode (or paste URL)"
                              value={showUrlVal}
                              onChange={(e) => {
                                const val = e.target.value;
                                imgIsManualRef.current = Boolean(val.trim());
                                setNewItem({ ...newItem, image: val });
                                setImgSourceLabel(val.trim() ? "URL" : "");
                              }}
                            />
                          </div>
                          <div className="img-picker-btns">
                            <input
                              ref={imgFileInputRef}
                              type="file"
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={handlePickProductImage}
                            />
                            <button
                              type="button"
                              className="img-pick-btn upload"
                              onClick={() => imgFileInputRef.current?.click()}
                              title="Upload photo from device"
                            >
                              <Upload size={11} /> Upload
                            </button>
                            <button
                              type="button"
                              className="img-pick-btn auto"
                              disabled={imgLookupLoading}
                              onClick={handleAutoFindProductImage}
                              title="Search 5 best photos by Name & Barcode"
                            >
                              {imgLookupLoading ? (
                                <Loader2 size={11} className="img-spin" />
                              ) : (
                                <Sparkles size={11} />
                              )}{" "}
                              Auto Find
                            </button>
                          </div>
                        </div>

                        {imgCandidates.length > 0 && (
                          <div className="img-candidates-strip">
                            <div className="img-cand-head">
                              <span>Best {imgCandidates.length} Matches (Name &amp; Barcode)</span>
                              <small>Tap to select</small>
                            </div>
                            <div className="img-cand-row">
                              {imgCandidates.map((cand, idx) => {
                                const isSel = (newItem.image || previewMatch.url) === cand.url;
                                return (
                                  <button
                                    key={`${cand.url}-${idx}`}
                                    type="button"
                                    className={`img-cand-btn ${isSel ? "active" : ""}`}
                                    onClick={() => {
                                      imgIsManualRef.current = idx !== 0;
                                      setNewItem((prev) => ({ ...prev, image: cand.url }));
                                      setImgSourceLabel(cand.label);
                                    }}
                                    title={`${cand.label} #${idx + 1}`}
                                  >
                                    <img
                                      src={cand.url}
                                      alt=""
                                      onError={(e) => {
                                        e.currentTarget.closest("button")?.remove();
                                      }}
                                    />
                                    <span className="img-cand-tag">{cand.label}</span>
                                    {isSel && (
                                      <span className="img-cand-check">
                                        <Check size={9} />
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </motion.div>

                {/* CARD 2: Pricing & Live Margin Bar */}
                {(() => {
                  const sp = Number(newItem.price) || 0;
                  const cp = Number(newItem.cost) || Math.round(sp * 0.78);
                  const profit = Math.max(0, sp - cp);
                  const margin = sp > 0 ? Math.min(100, Math.round((profit / sp) * 100)) : 0;
                  return (
                    <motion.div
                      className="aim-card aim-tone-green"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08, duration: 0.22 }}
                    >
                      <div className="aim-card-grid-2">
                        <div className="aim-field">
                          <label>Selling Price (₹)</label>
                          <div className="aim-curr-in">
                            <span className="aim-rupee">₹</span>
                            <input
                              type="number"
                              min="1"
                              placeholder="Set price"
                              value={newItem.price}
                              onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="aim-field">
                          <label>Cost Price (₹)</label>
                          <div className="aim-curr-in muted">
                            <span className="aim-rupee">₹</span>
                            <input
                              type="number"
                              min="0"
                              placeholder="Auto (78%)"
                              value={newItem.cost}
                              onChange={(e) => setNewItem({ ...newItem, cost: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="aim-margin-track">
                        <motion.div
                          className="aim-margin-fill"
                          initial={{ width: 0 }}
                          animate={{ width: `${margin}%` }}
                          transition={{ duration: 0.3, ease: "easeOut" }}
                        />
                      </div>
                    </motion.div>
                  );
                })()}

                {/* CARD 3: Stock, Unit & FEFO Expiry */}
                <motion.div
                  className="aim-card aim-tone-amber"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.13, duration: 0.22 }}
                >
                  <div className="aim-card-grid-stock">
                    <div className="aim-field">
                      <label>Stock Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={newItem.stock}
                        onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })}
                      />
                    </div>
                    <div className="aim-field">
                      <label>Unit</label>
                      <input
                        placeholder="1 pc"
                        value={newItem.unit}
                        onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                      />
                    </div>
                    <div className="aim-field">
                      <label>Expiry Date</label>
                      <input
                        type="date"
                        value={newItem.expiry}
                        onChange={(e) => setNewItem({ ...newItem, expiry: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="aim-exp-pills">
                    <span className="aim-exp-lbl">Quick Shelf Life</span>
                    <div className="aim-exp-group">
                      {[
                        { m: 1, lbl: "+1M" },
                        { m: 3, lbl: "+3M" },
                        { m: 6, lbl: "+6M" },
                        { m: 12, lbl: "+1Y" }
                      ].map((opt) => {
                        const iso = addMonthsIso(opt.m);
                        const isActive = newItem.expiry === iso;
                        return (
                          <button
                            key={opt.m}
                            type="button"
                            className={isActive ? "active" : ""}
                            onClick={() => setNewItem({ ...newItem, expiry: iso })}
                          >
                            {opt.lbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(() => {
                    const cn = newItem.name.trim().toLowerCase();
                    const cs = newItem.sku.trim().toLowerCase();
                    const existingMatch =
                      cn || cs
                        ? products.find(
                            (p) =>
                              (cs && p.sku.toLowerCase() === cs) ||
                              (cn && p.name.toLowerCase() === cn)
                          )
                        : null;
                    if (!existingMatch) return null;
                    const curBatches = normalizeBatches(existingMatch);
                    const nextTotal = existingMatch.stock + (Number(newItem.stock) || 0);
                    return (
                      <motion.div
                        className="batch-match-banner"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                      >
                        <div className="bm-head">
                          <strong>Existing item — adding new expiry batch</strong>
                          <span>Total will be {nextTotal} pcs</span>
                        </div>
                        <div className="bm-pills">
                          {curBatches.map((b, i) => (
                            <span key={b.id || i} className="inv-batch-pill">
                              {b.qty} pcs · {b.expiry}
                            </span>
                          ))}
                          <span className="inv-batch-pill new">
                            +{Number(newItem.stock) || 0} pcs · {newItem.expiry || addMonthsIso(3)}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })()}
                </motion.div>

                {/* CARD 4: Department & GST Slab */}
                <motion.div
                  className="aim-card aim-tone-violet"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18, duration: 0.22 }}
                >
                  <div className="aim-card-grid-2">
                    <div className="aim-field">
                      <label>Department</label>
                      <div className="dept-select-wrap aim-select-wrap">
                        <LayoutGrid size={13} className="dept-select-ico" />
                        <select
                          value={newItem.group}
                          onChange={(e) => setNewItem({ ...newItem, group: e.target.value })}
                        >
                          {categories.map((dept) => (
                            <option key={dept.id} value={dept.id}>
                              {dept.title}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={13} className="dept-select-arrow" />
                      </div>
                    </div>
                    <div className="aim-field">
                      <label>GST Slab (%)</label>
                      <div className="ledger-gst-row aim-gst-row">
                        <div className="ledger-gst-seg aim-gst-seg">
                          {[0, 5, 12, 18].map((g) => (
                            <button
                              key={g}
                              type="button"
                              className={Number(newItem.gst) === g ? "active" : ""}
                              onClick={() => setNewItem({ ...newItem, gst: g })}
                            >
                              {g}%
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          className="gst-manual-input aim-gst-in"
                          title="Custom GST %"
                          placeholder="%"
                          value={newItem.gst}
                          onChange={(e) => setNewItem({ ...newItem, gst: e.target.value === "" ? 0 : Number(e.target.value) })}
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              <div className="sheet-footer aim-footer">
                {/* 3-Cell Live Animated Profit Ledger Strip */}
                {(() => {
                  const sp = Number(newItem.price) || 0;
                  const cp = Number(newItem.cost) || Math.round(sp * 0.78);
                  const profit = Math.max(0, sp - cp);
                  const margin = sp > 0 ? Math.round((profit / sp) * 100) : 0;
                  const gstTone =
                    Number(newItem.gst) === 0
                      ? "t-neutral"
                      : Number(newItem.gst) <= 5
                        ? "t-green"
                        : Number(newItem.gst) <= 12
                          ? "t-amber"
                          : "t-violet";
                  return (
                    <div className="aim-kpi-strip">
                      <div className={`aim-kpi-box ${profit > 0 ? "is-pos" : ""}`}>
                        <span>Est. Profit</span>
                        <strong>₹{profit}/unit</strong>
                      </div>
                      <div className={`aim-kpi-box ${margin > 0 ? "is-pos" : ""}`}>
                        <span>Margin</span>
                        <strong>{margin}%</strong>
                      </div>
                      <div className={`aim-kpi-box ${gstTone}`}>
                        <span>GST</span>
                        <strong>{newItem.gst}%</strong>
                      </div>
                    </div>
                  );
                })()}

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  className="glow-save-btn"
                  disabled={imgLookupLoading}
                >
                  {imgLookupLoading ? (
                    <>
                      <Loader2 size={15} className="img-spin" /> Finding photo...
                    </>
                  ) : (
                    <>
                      <Plus size={16} />{" "}
                      {(() => {
                        const cn = newItem.name.trim().toLowerCase();
                        const cs = newItem.sku.trim().toLowerCase();
                        const found =
                          cn || cs
                            ? products.find(
                                (p) =>
                                  (cs && p.sku.toLowerCase() === cs) ||
                                  (cn && p.name.toLowerCase() === cn)
                              )
                            : null;
                        return found
                          ? `Add Batch (+${Number(newItem.stock) || 1} pcs) to ${found.name}`
                          : "Save Product to Store";
                      })()}
                    </>
                  )}
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Camera & USB Barcode Scanner Modal */}
      <AnimatePresence>
        {showScanner && (
          <motion.div
            className="modal-overlay"
            style={{ zIndex: 110 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowScanner(false)}
          >
            <motion.div
              className="modal-box"
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <h3 style={{ fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                  <img src="/icons/barcode.svg?v=2" alt="" style={{ width: 19, height: 19, display: "block" }} />{" "}
                  {scannerTarget === "cart" ? "Scan to Cart" : "Barcode Scanner"}
                </h3>
                <button type="button" className="sheet-close" onClick={() => setShowScanner(false)}>
                  <X size={16} />
                </button>
              </div>

              <div className="scanner-viewport">
                <video ref={videoRef} playsInline muted className="scanner-video" />
                <div className="scanner-laser" />
              </div>
              <p className="scanner-status">{scannerStatus}</p>

              <form
                className="scanner-manual-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = manualBarcode.trim();
                  if (!code) return;
                  applyScannedBarcode(code, scannerTarget);
                }}
              >
                <input
                  autoFocus
                  placeholder={
                    scannerTarget === "cart"
                      ? "Scan barcode or enter SKU (e.g. PM-101)..."
                      : "Type or scan USB barcode..."
                  }
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                />
                <button type="submit" className="solid-sm-btn">
                  {scannerTarget === "cart" ? "Add" : "Apply"}
                </button>
              </form>

              {scannerTarget === "cart" && (
                <div className="scan-quick-wrap">
                  <span className="scan-quick-label">Quick test scan:</span>
                  <div className="scan-quick-chips">
                    {[
                      { sku: "PM-101", label: "PM-101 Milk" },
                      { sku: "PM-401", label: "PM-401 Oil" },
                      { sku: "PM-501", label: "PM-501 Atta" },
                      { sku: "PM-901", label: "PM-901 Earbuds" }
                    ].map((chip) => (
                      <button
                        key={chip.sku}
                        type="button"
                        className="scan-quick-chip"
                        onClick={() => applyScannedBarcode(chip.sku, "cart")}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Set Store Offer & Margin Advisor Sheet */}
      <AnimatePresence>
        {showOfferBuilder && (() => {
          const selProd = products.find((p) => p.sku === offerDraft.sku) || products[0];
          if (!selProd) return null;
          const meta = computeProductOfferMeta(selProd);
          const dVal = Math.max(0, Number(offerDraft.discVal) || 0);
          const previewPrice =
            offerDraft.discType === "flat"
              ? Math.max(0, Math.round(selProd.price - dVal))
              : Math.max(0, Math.round(selProd.price * (1 - Math.min(100, dVal) / 100)));
          const previewProfit = previewPrice - selProd.cost;
          const isLoss = previewProfit < 0;

          return (
            <motion.div
              className="sheet-overlay no-print"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowOfferBuilder(false)}
            >
              <motion.form
                className="bottom-sheet"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                onSubmit={handleSaveCustomOffer}
              >
                <div className="sheet-header">
                  <div className="sheet-handle" />
                  <div className="modal-head" style={{ marginBottom: 4 }}>
                    <div className="sheet-title-wrap">
                      <div className="sheet-title-icon" style={{ background: "#ecfdf5", color: "#0c831f" }}>
                        <Tag size={18} />
                      </div>
                      <div>
                        <h3 className="sheet-title">Set Store Offer &amp; Discount</h3>
                        <span className="sheet-subtitle">Safe profit suggestion from your stock</span>
                      </div>
                    </div>
                    <button type="button" className="sheet-close" onClick={() => setShowOfferBuilder(false)}>
                      <X size={18} />
                    </button>
                  </div>
                </div>

                <div className="sheet-scroll-body">
                  <div className="ob-field">
                    <label>Select Store Item</label>
                    <select
                      value={offerDraft.sku}
                      onChange={(e) => {
                        const nextProd = products.find((p) => p.sku === e.target.value);
                        const nextMeta = nextProd ? computeProductOfferMeta(nextProd) : meta;
                        setOfferDraft((prev) => ({
                          ...prev,
                          sku: e.target.value,
                          discType: "pct",
                          discVal: String(nextMeta.suggestedPct || 5),
                          label: nextMeta.tag === "EXPIRING" ? "Clearance" : "Store Promo"
                        }));
                      }}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.sku}>
                          {p.name} ({p.sku}) — ₹{p.price} (Cost ₹{p.cost})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Smart Suggestion Banner */}
                  <div className="ob-suggest-box">
                    <img src={selProd.image} alt={selProd.name} className="ob-thumb" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong>{meta.reason}</strong>
                      <span>
                        Stock: {selProd.stock} pcs · Max safe disc: {meta.marginPct}% (₹{meta.profit})
                      </span>
                    </div>
                    <button
                      type="button"
                      className="ob-use-btn"
                      onClick={() =>
                        setOfferDraft((prev) => ({
                          ...prev,
                          discType: "pct",
                          discVal: String(meta.suggestedPct || 5)
                        }))
                      }
                    >
                      Use {meta.suggestedPct}%
                    </button>
                  </div>

                  <div className="ob-row-2">
                    <div className="ob-field">
                      <label>Offer / Company Tag</label>
                      <input
                        type="text"
                        placeholder="e.g. Winter Deal, Clearance"
                        value={offerDraft.label}
                        onChange={(e) => setOfferDraft((prev) => ({ ...prev, label: e.target.value }))}
                      />
                    </div>

                    <div className="ob-field">
                      <label>Discount ({offerDraft.discType === "pct" ? "%" : "₹"})</label>
                      <div className="ob-disc-input-row">
                        <div className="cart-disc-mode">
                          <button
                            type="button"
                            className={offerDraft.discType === "pct" ? "active" : ""}
                            onClick={() => setOfferDraft((prev) => ({ ...prev, discType: "pct" }))}
                          >
                            %
                          </button>
                          <button
                            type="button"
                            className={offerDraft.discType === "flat" ? "active" : ""}
                            onClick={() => setOfferDraft((prev) => ({ ...prev, discType: "flat" }))}
                          >
                            ₹
                          </button>
                        </div>
                        <input
                          type="number"
                          min="1"
                          max={offerDraft.discType === "pct" ? 90 : selProd.price}
                          value={offerDraft.discVal}
                          onChange={(e) => setOfferDraft((prev) => ({ ...prev, discVal: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sheet-footer">
                  <div className="ledger-profit-strip">
                    <div>
                      <span>Offer Price</span>
                      <strong>₹{previewPrice}</strong>
                    </div>
                    <div>
                      <span>Cost Price</span>
                      <strong>₹{selProd.cost}</strong>
                    </div>
                    <div>
                      <span>{isLoss ? "Loss/unit" : "Profit/unit"}</span>
                      <strong style={{ color: isLoss ? "#dc2626" : "#047857" }}>
                        {isLoss ? `-₹${Math.abs(previewProfit)}` : `+₹${previewProfit}`}
                      </strong>
                    </div>
                  </div>

                  <div className="two-col">
                    <button
                      type="button"
                      className="outline-full-btn"
                      onClick={() => {
                        handleApplyCompanyOffer({
                          sku: selProd.sku,
                          discType: offerDraft.discType,
                          discVal: dVal
                        });
                        setShowOfferBuilder(false);
                      }}
                    >
                      Apply to Bill
                    </button>
                    <button type="submit" className="glow-save-btn">
                      Save Offer
                    </button>
                  </div>
                </div>
              </motion.form>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Settings Sidebar Drawer (All Options) */}
      <SettingsSidebar
        isOpen={showSettingsSidebar}
        onClose={() => setShowSettingsSidebar(false)}
        settings={settings}
        onUpdateSettings={(next) => {
          setSettings(next);
          if (next.defaultPayment !== settings.defaultPayment && cartSummary.itemCount === 0) {
            setPaymentMode(next.defaultPayment);
          }
          if (Number(next.defaultGst) !== Number(settings.defaultGst)) {
            setNewItem((prev) => ({ ...prev, gst: Number(next.defaultGst) }));
          }
        }}
        onResetSettings={() => {
          setSettings(DEFAULT_SETTINGS);
          localStorage.removeItem("poumon_settings");
          setPaymentMode(DEFAULT_SETTINGS.defaultPayment);
          setDiscountPercent(DEFAULT_SETTINGS.defaultDiscount);
          setNewItem((prev) => ({ ...prev, gst: DEFAULT_SETTINGS.defaultGst }));
        }}
        onResetShiftData={() => {
          localStorage.removeItem("poumon_bills");
          localStorage.removeItem("poumon_stockin_bills");
          localStorage.removeItem("poumon_online_bills");
          setBills(INITIAL_BILLS);
          setStockInBills(INITIAL_STOCK_IN_BILLS);
          setOnlineBills(INITIAL_ONLINE_BILLS);
        }}
        onExportBackup={(fmt) => {
          const todayIso = new Date().toISOString().slice(0, 10);
          let shortcutsData = [];
          try {
            shortcutsData = JSON.parse(localStorage.getItem("poumon_shortcuts") || "[]");
          } catch {
            shortcutsData = [];
          }
          const fullSnapshot = {
            app: "Poumon Mini Mall Retail POS",
            version: "2.6",
            exportedAt: new Date().toISOString(),
            summary: {
              products: products.length,
              walkInBills: bills.length,
              stockInBills: stockInBills.length,
              onlineBills: onlineBills.length,
              categories: categories.length,
              homeTabs: homeTabs.length,
              customOffers: customOffers.length,
              totalIncome: Math.round(analytics.totalIncome || 0),
              totalGst: Number((analytics.totalGst || 0).toFixed(2)),
              netProfit: Math.round(analytics.netProfit || 0)
            },
            settings,
            products,
            bills,
            stockInBills,
            onlineBills,
            categories,
            homeTabs,
            customOffers,
            billsRailCfg,
            reportSectionsCfg,
            shortcuts: shortcutsData
          };
          try {
            localStorage.setItem("poumon_last_backup_at", new Date().toLocaleString());
          } catch {
            // ignore storage errors
          }

          if (fmt === "json") {
            triggerSqliteFileBackup();
            saveTextExport(
              JSON.stringify(fullSnapshot, null, 2),
              `poumon-full-db-backup-${todayIso}.json`,
              "application/json;charset=utf-8",
              true
            );
            return fullSnapshot;
          }

          const unifiedRows = [
            ...products.map((p) => ({
              type: "PRODUCT",
              id: p.sku,
              name: p.name,
              date: p.expiry || "N/A",
              qty: p.stock ?? 0,
              amount: p.price,
              cost: p.cost,
              gst: p.gst,
              meta: p.group,
              details: Array.isArray(p.batches) ? p.batches.map((b) => `${b.qty}@${b.expiry}`).join("; ") : ""
            })),
            ...bills.map((b) => ({
              type: "WALKIN_BILL",
              id: b.billNo,
              name: b.customer,
              date: b.date,
              qty: (b.items || []).reduce((s, it) => s + (it.qty || 1), 0),
              amount: b.grandTotal,
              cost: b.costTotal ?? 0,
              gst: b.gstTotal ?? 0,
              meta: b.paymentMode,
              details: (b.items || []).map((it) => `${it.name} x${it.qty}`).join("; ")
            })),
            ...stockInBills.map((sb) => ({
              type: "STOCKIN_BILL",
              id: sb.billNo,
              name: sb.party,
              date: sb.date,
              qty: (sb.items || []).reduce((s, it) => s + (it.qty || 1), 0),
              amount: sb.grandTotal,
              cost: sb.grandTotal,
              gst: 0,
              meta: sb.paymentMode || "Stock-In",
              details: (sb.items || []).map((it) => `${it.name} x${it.qty}`).join("; ")
            })),
            ...onlineBills.map((ob) => ({
              type: "ONLINE_ORDER",
              id: ob.billNo,
              name: ob.party,
              date: ob.date,
              qty: (ob.items || []).reduce((s, it) => s + (it.qty || 1), 0),
              amount: ob.grandTotal,
              cost: 0,
              gst: 0,
              meta: ob.status || "Online",
              details: (ob.items || []).map((it) => `${it.name} x${it.qty}`).join("; ")
            })),
            ...categories.map((c) => ({
              type: "CATEGORY",
              id: c.id,
              name: c.title,
              date: "",
              qty: products.filter((p) => p.group === c.id).length,
              amount: 0,
              cost: 0,
              gst: 0,
              meta: "",
              details: c.images?.[0] || ""
            })),
            ...homeTabs.map((t) => ({
              type: "HOME_TAB",
              id: t.id,
              name: t.label,
              date: "",
              qty: 0,
              amount: 0,
              cost: 0,
              gst: 0,
              meta: "",
              details: t.icon || ""
            })),
            ...customOffers.map((o) => ({
              type: "OFFER",
              id: o.id,
              name: o.title,
              date: "",
              qty: 0,
              amount: o.offerPrice ?? 0,
              cost: 0,
              gst: 0,
              meta: o.badge || "",
              details: o.sku || ""
            }))
          ];
          downloadDataset(
            fmt,
            `poumon-full-db-backup-${todayIso}`,
            unifiedRows,
            `${settings.storeName || "Poumon Mini Mall"} Full Database Backup`
          );
          return fullSnapshot;
        }}
        onGetFullBackup={() => {
          let shortcutsData = [];
          try {
            shortcutsData = JSON.parse(localStorage.getItem("poumon_shortcuts") || "[]");
          } catch {
            shortcutsData = [];
          }
          return {
            app: "Poumon Mini Mall Retail POS",
            version: "2.6",
            exportedAt: new Date().toISOString(),
            summary: {
              products: products.length,
              walkInBills: bills.length,
              stockInBills: stockInBills.length,
              onlineBills: onlineBills.length,
              categories: categories.length,
              homeTabs: homeTabs.length,
              customOffers: customOffers.length,
              totalIncome: Math.round(analytics.totalIncome || 0),
              totalGst: Number((analytics.totalGst || 0).toFixed(2)),
              netProfit: Math.round(analytics.netProfit || 0)
            },
            settings,
            products,
            bills,
            stockInBills,
            onlineBills,
            categories,
            homeTabs,
            customOffers,
            billsRailCfg,
            reportSectionsCfg,
            shortcuts: shortcutsData
          };
        }}
        onImportFullBackup={(jsonText) => {
          try {
            const snap = JSON.parse(jsonText);
            if (!snap || typeof snap !== "object") return false;
            if (Array.isArray(snap.products)) setProducts(snap.products);
            if (Array.isArray(snap.bills)) setBills(snap.bills);
            if (Array.isArray(snap.stockInBills)) setStockInBills(snap.stockInBills);
            if (Array.isArray(snap.onlineBills)) setOnlineBills(snap.onlineBills);
            if (Array.isArray(snap.categories) && snap.categories.length > 0) setCategories(snap.categories);
            if (Array.isArray(snap.homeTabs) && snap.homeTabs.length > 0) setHomeTabs(snap.homeTabs);
            if (Array.isArray(snap.customOffers)) setCustomOffers(snap.customOffers);
            if (Array.isArray(snap.billsRailCfg) && snap.billsRailCfg.length > 0) setBillsRailCfg(snap.billsRailCfg);
            if (Array.isArray(snap.reportSectionsCfg) && snap.reportSectionsCfg.length > 0) setReportSectionsCfg(snap.reportSectionsCfg);
            if (snap.settings && typeof snap.settings === "object") {
              setSettings({ ...DEFAULT_SETTINGS, ...snap.settings });
            }
            if (Array.isArray(snap.shortcuts) && snap.shortcuts.length > 0) {
              localStorage.setItem("poumon_shortcuts", JSON.stringify(snap.shortcuts));
            }
            return true;
          } catch {
            return false;
          }
        }}
        onNavigate={(nav) => setActiveNav(nav)}
        onOpenOfferBuilder={() => openOfferBuilderFor(products[0])}
        onOpenAddProduct={() => {
          setNewItem((prev) => ({ ...prev, gst: Number(settings.defaultGst ?? 5) }));
          setShowAddItemModal(true);
        }}
        onOpenShiftDesk={() => setShowStaffModal(true)}
        stats={{
          skuCount: products.length,
          billCount: analytics.billCount,
          totalIncome: analytics.totalIncome
        }}
        categories={categories}
        products={products}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
        onUpdateCategory={handleUpdateCategory}
        onReorderCategories={setCategories}
        onResetCategories={handleResetCategories}
        homeTabs={homeTabs}
        onAddHomeTab={handleAddHomeTab}
        onDeleteHomeTab={handleDeleteHomeTab}
        onResetHomeTabs={handleResetHomeTabs}
        billsRailCfg={billsRailCfg}
        onUpdateBillsRail={setBillsRailCfg}
        onResetBillsRail={() => {
          setBillsRailCfg(DEFAULT_BILLS_RAIL);
          localStorage.removeItem("poumon_bills_tabs_cfg");
        }}
        reportSectionsCfg={reportSectionsCfg}
        onUpdateReportSections={setReportSectionsCfg}
        onResetReportSections={() => {
          setReportSectionsCfg(DEFAULT_REPORT_SECTIONS);
          localStorage.removeItem("poumon_report_sections_cfg");
        }}
        homeSectionsCfg={homeSectionsCfg}
        onUpdateHomeSections={setHomeSectionsCfg}
        onResetHomeSections={() => {
          setHomeSectionsCfg(DEFAULT_HOME_SECTIONS);
          localStorage.removeItem("poumon_home_sections_cfg");
        }}
        sqliteStatus={sqliteStatus}
      />

      <WelcomeSplash
        isOpen={showWelcome}
        onEnter={() => {
          setShowWelcome(false);
          setBarsVisible(true);
        }}
        storeName={settings.storeName || "পৌমন মিনি মল"}
      />
    </div>
  );
}
