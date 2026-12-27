import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Store,
  CreditCard,
  Percent,
  Tag,
  Printer,
  LayoutGrid,
  Sparkles,
  AlertTriangle,
  Clock,
  Home,
  Receipt,
  BarChart3,
  Plus,
  MessageSquare,
  Download,
  RotateCcw,
  ChevronRight,
  Lock,
  FolderPlus,
  Trash2,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Upload,
  Loader2,
  Image as ImageIcon,
  Mail,
  Cloud,
  Check,
  Usb,
  Bluetooth,
  Sun,
  Moon,
  Monitor
} from "lucide-react";
import {
  matchLocalProductImage,
  fetchAutoProductImage,
  resizeImageFileToDataUrl
} from "../utils/productImageFinder";
import {
  setConnectedPosDevice,
  clearConnectedPosDevice
} from "../utils/escPosPrinter";

const CATEGORY_IMG_CHOICES = [
  "/images/juice.jpg",
  "/images/cola.jpg",
  "/images/coffee.jpg",
  "/images/almonds.jpg",
  "/images/chocolate.jpg",
  "/images/noodles.jpg",
  "/images/milk.jpg",
  "/images/apple.jpg",
  "/images/oil.jpg",
  "/images/atta.jpg",
  "/images/chips.jpg",
  "/images/water.jpg"
];

const HOME_TAB_ICON_CHOICES = [
  "/icons/tab-all-pro.png",
  "/icons/tab-christmas-pro.png",
  "/icons/tab-winter-pro.png",
  "/icons/tab-electronics-pro.png",
  "/icons/tab-beauty-pro.png",
  "/icons/bill-all-3d.png?v=3",
  "/icons/bill-walkin-3d.png?v=3",
  "/icons/bill-online-3d.png?v=3",
  "/icons/bill-stockin-3d.png?v=3",
  "/icons/bill-upi-3d.png?v=3",
  "/icons/bill-cash-3d.png?v=3",
  "/icons/ai-top-3d.png"
];

const SHORTCUT_TARGETS = [
  { id: "home", label: "Home / Billing Desk", icon: Home },
  { id: "categories", label: "Store Inventory", icon: LayoutGrid },
  { id: "bills", label: "All Bills Hub", icon: Receipt },
  { id: "reports", label: "Reports & GST", icon: BarChart3 },
  { id: "print", label: "Bill Cart & Print", icon: Printer },
  { id: "offer", label: "Set Store Offer", icon: Tag },
  { id: "add_product", label: "Add New Product", icon: Plus },
  { id: "assistant", label: "Poumon AI Assistant", icon: MessageSquare }
];

const SHORTCUT_ICON_MAP = {
  home: Home,
  categories: LayoutGrid,
  bills: Receipt,
  reports: BarChart3,
  print: Printer,
  offer: Tag,
  add_product: Plus,
  assistant: MessageSquare
};

const SHORTCUT_TONES = [
  { id: "blue", hex: "#2563eb" },
  { id: "green", hex: "#16a34a" },
  { id: "amber", hex: "#d97706" },
  { id: "purple", hex: "#7c3aed" },
  { id: "rose", hex: "#dc2626" },
  { id: "slate", hex: "#475569" }
];

const DEFAULT_SHORTCUTS = [
  { id: "sc-home", label: "Home / Billing Desk", target: "home", tone: "blue", visible: true },
  { id: "sc-cat", label: "Store Inventory & Stock", target: "categories", tone: "slate", visible: true },
  { id: "sc-bills", label: "All Bills Hub", target: "bills", tone: "slate", visible: true },
  { id: "sc-reports", label: "Reports & GST Analytics", target: "reports", tone: "green", visible: true },
  { id: "sc-offer", label: "Set Store Offer & Discount", target: "offer", tone: "amber", visible: true },
  { id: "sc-add", label: "Add New Product", target: "add_product", tone: "blue", visible: true },
  { id: "sc-ai", label: "Shift Desk Assistant", target: "assistant", tone: "slate", visible: true }
];

export const DEFAULT_SETTINGS = {
  storeName: "পৌমন মিনি মল",
  storeSub: "Poumon Mini Mall • Retail POS",
  gstin: "19AABCP4821M1Z4",
  storePhone: "",
  invoicePrefix: "PM-2026-",
  footerNote: "Thank you for shopping at Poumon Mini Mall!",
  defaultPayment: "UPI",
  defaultGst: 5,
  defaultDiscount: 0,
  showSeasonalStrip: true,
  showOffersStrip: true,
  autoPrintOnSave: false,
  roundOffTotal: false,
  lowStockLimit: 20,
  expiryAlertDays: 45,
  themeMode: "day"
};

function IosToggleRow({ icon: Icon, tone = "slate", label, checked, onChange }) {
  return (
    <button
      type="button"
      className="ios-row"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span className={`ios-ico-box tone-${tone}`}>
        <Icon size={15} strokeWidth={2} />
      </span>
      <div className="ios-row-txt">
        <strong>{label}</strong>
      </div>
      <span className={`ios-switch ${checked ? "on" : ""}`}>
        <i />
      </span>
    </button>
  );
}

export default function SettingsSidebar({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetSettings,
  onResetShiftData,
  onExportBackup,
  onGetFullBackup,
  onImportFullBackup,
  onNavigate,
  onOpenOfferBuilder,
  onOpenAddProduct,
  onOpenShiftDesk,
  stats,
  categories = [],
  products = [],
  onAddCategory,
  onDeleteCategory,
  onUpdateCategory,
  onReorderCategories,
  onResetCategories,
  homeTabs = [],
  onAddHomeTab,
  onDeleteHomeTab,
  onResetHomeTabs,
  billsRailCfg = [],
  onUpdateBillsRail,
  onResetBillsRail,
  reportSectionsCfg = [],
  onUpdateReportSections,
  onResetReportSections,
  homeSectionsCfg = [],
  onUpdateHomeSections,
  onResetHomeSections,
  sqliteStatus = { online: false, file: "data/poumon.db", counts: null },
  asPage = false
}) {
  const [editStoreOpen, setEditStoreOpen] = useState(false);
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [manageTabsOpen, setManageTabsOpen] = useState(false);
  const [manageHomeOpen, setManageHomeOpen] = useState(false);
  const [manageBillsOpen, setManageBillsOpen] = useState(false);
  const [manageReportsOpen, setManageReportsOpen] = useState(false);
  const [manageShortcutsOpen, setManageShortcutsOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatImg, setNewCatImg] = useState("");
  const [catImgSource, setCatImgSource] = useState("");
  const [catLookupLoading, setCatLookupLoading] = useState(false);
  const [catRowLookupId, setCatRowLookupId] = useState(null);
  const catFileInputRef = React.useRef(null);
  const rowFileInputRef = React.useRef(null);
  const [rowUploadTargetId, setRowUploadTargetId] = useState(null);
  const [newTabName, setNewTabName] = useState("");
  const [newTabIcon, setNewTabIcon] = useState(HOME_TAB_ICON_CHOICES[0]);
  const [newHomeSecTitle, setNewHomeSecTitle] = useState("");
  const [newHomeSecGroup, setNewHomeSecGroup] = useState("all");
  const [shortcuts, setShortcuts] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_shortcuts");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SHORTCUTS;
    } catch {
      return DEFAULT_SHORTCUTS;
    }
  });
  const [newScLabel, setNewScLabel] = useState("");
  const [newScTarget, setNewScTarget] = useState("home");
  const [newScTone, setNewScTone] = useState("blue");
  const [confirmResetSettings, setConfirmResetSettings] = useState(false);
  const [confirmResetData, setConfirmResetData] = useState(false);
  const [emailBackupOpen, setEmailBackupOpen] = useState(false);
  const [backupEmail, setBackupEmail] = useState(() => localStorage.getItem("poumon_backup_email") || "");
  const [autoBackupFreq, setAutoBackupFreq] = useState(() => localStorage.getItem("poumon_auto_backup_freq") || "Daily");
  const [lastBackupAt, setLastBackupAt] = useState(() => localStorage.getItem("poumon_last_backup_at") || "");
  const [backupStatus, setBackupStatus] = useState("");
  const [backingUp, setBackingUp] = useState(false);
  const restoreInputRef = React.useRef(null);

  // Real USB / Bluetooth POS hardware connection state
  const [posPanelOpen, setPosPanelOpen] = useState(false);
  const [posConn, setPosConn] = useState(null); // { mode: "usb"|"bt"|"serial", name, device }
  const [posBusy, setPosBusy] = useState(false);
  const [posMsg, setPosMsg] = useState("");

  // Sync live POS hardware handle to shared registry for ThermalReceipt auto-printing
  useEffect(() => {
    setConnectedPosDevice(posConn);
  }, [posConn]);

  // Detect already-permitted USB POS devices and react live to plug/unplug
  useEffect(() => {
    const usb = typeof navigator !== "undefined" ? navigator.usb : null;
    if (!usb) return;
    let alive = true;
    usb
      .getDevices()
      .then((devices) => {
        if (!alive) return;
        if (devices && devices.length > 0) {
          const d = devices[0];
          setPosConn({
            mode: "usb",
            name: d.productName || d.manufacturerName || "USB POS Device",
            device: d
          });
        }
      })
      .catch(() => {});

    const onDisconnect = (ev) => {
      setPosConn((prev) => (prev?.device === ev.device || prev?.mode === "usb" ? null : prev));
      setPosMsg("USB device disconnected");
    };
    usb.addEventListener("disconnect", onDisconnect);
    return () => {
      alive = false;
      usb.removeEventListener("disconnect", onDisconnect);
    };
  }, []);

  const connectUsbPos = async () => {
    if (posBusy) return;
    setPosBusy(true);
    setPosMsg("");
    try {
      if (navigator.usb) {
        const device = await navigator.usb.requestDevice({ filters: [] });
        try {
          if (!device.opened) await device.open();
        } catch {
          // Device may still be recognized by OS HID/printer driver; keep linked reference
        }
        const name = device.productName || device.manufacturerName || "USB POS Device";
        setPosConn({ mode: "usb", name, device });
        setPosMsg(`Connected: ${name}`);
      } else if (navigator.serial) {
        const port = await navigator.serial.requestPort();
        setPosConn({ mode: "serial", name: "USB Serial POS", device: port });
        setPosMsg("Connected: USB Serial POS");
      } else {
        setPosMsg("Use Chrome/Edge for USB connect");
      }
    } catch (err) {
      if (err?.name !== "NotFoundError") {
        setPosMsg("USB connect cancelled or blocked");
      }
    } finally {
      setPosBusy(false);
    }
  };

  const connectBluetoothPos = async () => {
    if (posBusy) return;
    setPosBusy(true);
    setPosMsg("");
    try {
      if (!navigator.bluetooth) {
        setPosMsg("Use Chrome/Edge for Bluetooth");
        return;
      }
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ["000018f0-0000-1000-8000-00805f9b34fb", "battery_service"]
      });
      const onBtDisc = () => {
        setPosConn((prev) => (prev?.device === device ? null : prev));
        setPosMsg("Bluetooth device disconnected");
      };
      device.addEventListener("gattserverdisconnected", onBtDisc);
      try {
        if (device.gatt && !device.gatt.connected) {
          await device.gatt.connect();
        }
      } catch {
        // Classic/bonded BT devices may not expose GATT; still keep live selected ref
      }
      const name = device.name || "Bluetooth POS";
      setPosConn({ mode: "bt", name, device });
      setPosMsg(`Connected: ${name}`);
    } catch (err) {
      if (err?.name !== "NotFoundError") {
        setPosMsg("Bluetooth connect cancelled");
      }
    } finally {
      setPosBusy(false);
    }
  };

  const disconnectPos = async () => {
    const cur = posConn;
    setPosConn(null);
    clearConnectedPosDevice();
    setPosMsg("POS disconnected");
    try {
      if (cur?.mode === "usb" && cur.device?.opened) await cur.device.close();
      if (cur?.mode === "bt" && cur.device?.gatt?.connected) cur.device.gatt.disconnect();
      if (cur?.mode === "serial" && cur.device?.close) await cur.device.close();
    } catch {
      // ignore close errors
    }
  };

  // Lock background page scroll completely while the menu drawer is open (drawer mode only)
  useEffect(() => {
    if (asPage || !isOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [asPage, isOpen]);

  const saveShortcuts = (next) => {
    setShortcuts(next);
    try {
      localStorage.setItem("poumon_shortcuts", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const runShortcutTarget = (target) => {
    if (target === "home" || target === "categories" || target === "bills" || target === "reports" || target === "print") {
      onNavigate(target);
    } else if (target === "offer" && onOpenOfferBuilder) {
      onOpenOfferBuilder();
    } else if (target === "add_product" && onOpenAddProduct) {
      onOpenAddProduct();
    } else if (target === "assistant" && onOpenShiftDesk) {
      onOpenShiftDesk();
    }
  };

  const moveShortcut = (idx, dir) => {
    const swap = idx + dir;
    if (swap < 0 || swap >= shortcuts.length) return;
    const copy = shortcuts.slice();
    [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
    saveShortcuts(copy);
  };

  const handleAddShortcut = () => {
    const clean = newScLabel.trim();
    if (!clean) return;
    const next = [
      ...shortcuts,
      { id: `sc-${Date.now()}`, label: clean, target: newScTarget, tone: newScTone, visible: true }
    ];
    saveShortcuts(next);
    setNewScLabel("");
  };

  const handleCatFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 320, 0.78);
      setNewCatImg(dataUrl);
      setCatImgSource("Uploaded");
    } catch {
      setCatImgSource("Invalid");
    } finally {
      e.target.value = "";
    }
  };

  const handleRowCatFilePick = async (e) => {
    const file = e.target.files?.[0];
    const targetId = rowUploadTargetId;
    setRowUploadTargetId(null);
    if (!file || !targetId || !onUpdateCategory) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 320, 0.78);
      onUpdateCategory(targetId, { image: dataUrl });
    } finally {
      e.target.value = "";
    }
  };

  const handleAutoFindNewCatImage = async () => {
    if (catLookupLoading) return;
    const clean = newCatName.trim();
    setCatLookupLoading(true);
    setCatImgSource("Searching...");
    try {
      const found = await fetchAutoProductImage(clean || "grocery", "", "", categories);
      setNewCatImg(found.url);
      setCatImgSource(found.label);
    } finally {
      setCatLookupLoading(false);
    }
  };

  const handleAutoFindExistingCat = async (cat) => {
    if (catRowLookupId || !onUpdateCategory) return;
    setCatRowLookupId(cat.id);
    try {
      const found = await fetchAutoProductImage(cat.title, "", cat.id, categories);
      if (found?.url) onUpdateCategory(cat.id, { image: found.url });
    } finally {
      setCatRowLookupId(null);
    }
  };

  const handleCreateCategory = async () => {
    const clean = newCatName.trim();
    if (!clean || !onAddCategory || catLookupLoading) return;
    let finalImg = newCatImg.trim();
    if (!finalImg) {
      setCatLookupLoading(true);
      setCatImgSource("Searching...");
      try {
        const found = await fetchAutoProductImage(clean, "", "", categories);
        finalImg = found.url;
      } finally {
        setCatLookupLoading(false);
      }
    }
    onAddCategory({ title: clean, image: finalImg || "/images/chips.jpg" });
    setNewCatName("");
    setNewCatImg("");
    setCatImgSource("");
  };

  const set = (patch) => onUpdateSettings({ ...settings, ...patch });

  const cycleOption = (key, options) => {
    const idx = options.indexOf(settings[key]);
    const next = options[(idx + 1) % options.length];
    set({ [key]: next });
  };

  const innerContent = (
    <>
      {/* Clean iOS Top Bar */}
      <div className={asPage ? "ios-head ios-page-head" : "ios-head"}>
        <div>
          <h3>{asPage ? "Profile & Settings" : "Settings"}</h3>
          <span>{settings.storeName || "পৌমন মিনি মল"} · {stats.skuCount} SKUs</span>
        </div>
        {!asPage && (
          <button
            type="button"
            className="ios-close-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className={asPage ? "ios-body ios-page-body" : "ios-body"}>
              {/* SECTION 1: ACCOUNT / STORE DETAILS */}
              <div className="ios-sec-lbl">STORE DETAILS</div>
              <div className="ios-card">
                <div className="ios-kv-row">
                  <span>Store Name</span>
                  <strong>{settings.storeName || "পৌমন মিনি মল"}</strong>
                </div>
                <div className="ios-kv-row">
                  <span>GSTIN</span>
                  <strong className="mono">{settings.gstin || "19AABCP4821M1Z4"}</strong>
                </div>
                <div className="ios-kv-row">
                  <span>Sales Today</span>
                  <strong>
                    ₹{Math.round(stats.totalIncome).toLocaleString("en-IN")} ({stats.billCount} bills)
                  </strong>
                </div>
                <button
                  type="button"
                  className="ios-kv-row ios-pos-btn"
                  onClick={() => setPosPanelOpen((v) => !v)}
                  title="Connect USB or Bluetooth POS hardware"
                >
                  <span>Counter Role</span>
                  <div className="ios-role-wrap">
                    <strong>POS Billing</strong>
                    <span className={posConn ? "ios-active-pill" : "ios-offline-pill"}>
                      {posConn ? "Active" : "Offline"}
                    </span>
                    <ChevronRight
                      size={13}
                      className={`ios-chev ${posPanelOpen ? "rot" : ""}`}
                    />
                  </div>
                </button>
                <AnimatePresence>
                  {posPanelOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in ios-pos-panel">
                        {posConn ? (
                          <div className="ios-pos-connected">
                            <span className="ios-pos-conn-ico">
                              {posConn.mode === "bt" ? <Bluetooth size={13} /> : <Usb size={13} />}
                            </span>
                            <div className="ios-pos-conn-txt">
                              <strong>{posConn.name}</strong>
                              <span>{posConn.mode === "bt" ? "Bluetooth Connected" : "USB Connected"}</span>
                            </div>
                            <button
                              type="button"
                              className="ios-pos-disc-btn"
                              onClick={disconnectPos}
                            >
                              Disconnect
                            </button>
                          </div>
                        ) : (
                          <div className="ios-pos-actions">
                            <button
                              type="button"
                              className="ios-pos-conn-btn usb"
                              disabled={posBusy}
                              onClick={connectUsbPos}
                            >
                              {posBusy ? <Loader2 size={12} className="img-spin" /> : <Usb size={12} />}
                              Connect USB
                            </button>
                            <button
                              type="button"
                              className="ios-pos-conn-btn bt"
                              disabled={posBusy}
                              onClick={connectBluetoothPos}
                            >
                              {posBusy ? <Loader2 size={12} className="img-spin" /> : <Bluetooth size={12} />}
                              Bluetooth
                            </button>
                          </div>
                        )}
                        {posMsg && <span className="ios-pos-msg">{posMsg}</span>}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setEditStoreOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-blue">
                    <Store size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Edit Store Info</strong>
                  </div>
                  <span className="ios-val">{editStoreOpen ? "Done" : settings.invoicePrefix}</span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${editStoreOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {editStoreOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in">
                        <label>Store Name</label>
                        <input
                          type="text"
                          value={settings.storeName}
                          onChange={(e) => set({ storeName: e.target.value })}
                          placeholder="পৌমন মিনি মল"
                        />
                        <label>Invoice Subtitle</label>
                        <input
                          type="text"
                          value={settings.storeSub}
                          onChange={(e) => set({ storeSub: e.target.value })}
                          placeholder="Poumon Mini Mall • Retail POS"
                        />
                        <div className="ios-sub-grid">
                          <div>
                            <label>GSTIN</label>
                            <input
                              type="text"
                              value={settings.gstin}
                              onChange={(e) => set({ gstin: e.target.value.toUpperCase() })}
                            />
                          </div>
                          <div>
                            <label>Bill Prefix</label>
                            <input
                              type="text"
                              value={settings.invoicePrefix}
                              onChange={(e) => set({ invoicePrefix: e.target.value })}
                            />
                          </div>
                        </div>
                        <label>Store Phone (optional)</label>
                        <input
                          type="tel"
                          value={settings.storePhone}
                          onChange={(e) => set({ storePhone: e.target.value })}
                          placeholder="+91 98XXXXXXXX"
                        />
                        <label>Invoice Footer Note</label>
                        <input
                          type="text"
                          value={settings.footerNote}
                          onChange={(e) => set({ footerNote: e.target.value })}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SECTION 1B: APPEARANCE (Day / Night / Auto) */}
              <div className="ios-sec-lbl">APPEARANCE</div>
              <div className="ios-card">
                <div className="ios-theme-row">
                  <div className="ios-theme-head">
                    <span className={`ios-ico-box ${settings.themeMode === "night" ? "tone-purple" : "tone-amber"}`}>
                      {settings.themeMode === "night" ? (
                        <Moon size={15} strokeWidth={2.2} />
                      ) : settings.themeMode === "auto" ? (
                        <Monitor size={15} strokeWidth={2.2} />
                      ) : (
                        <Sun size={15} strokeWidth={2.2} />
                      )}
                    </span>
                    <div className="ios-row-txt">
                      <strong>Day / Night Mode</strong>
                      <span className="ios-theme-sub">
                        {settings.themeMode === "night"
                          ? "Night theme active across all pages"
                          : settings.themeMode === "auto"
                            ? "Follows phone system appearance"
                            : "Warm Cream & Crimson day theme"}
                      </span>
                    </div>
                  </div>
                  <div className="ios-theme-seg" role="radiogroup" aria-label="Theme Mode">
                    {[
                      { id: "day", label: "Day", icon: Sun },
                      { id: "night", label: "Night", icon: Moon },
                      { id: "auto", label: "Auto", icon: Monitor }
                    ].map((opt) => {
                      const OptIcon = opt.icon;
                      const current = settings.themeMode || "day";
                      const active = current === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`ios-theme-btn ${active ? "active" : ""}`}
                          onClick={() => set({ themeMode: opt.id })}
                        >
                          {active && (
                            <motion.span
                              layoutId="themeModePill"
                              className="ios-theme-pill"
                              transition={{ type: "spring", stiffness: 520, damping: 36 }}
                            />
                          )}
                          <span className="ios-theme-btn-in">
                            <OptIcon size={13} strokeWidth={2.2} />
                            <span>{opt.label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* SECTION 2: PREFERENCES & BILLING */}
              <div className="ios-sec-lbl">PREFERENCES &amp; BILLING</div>
              <div className="ios-card">
                <button
                  type="button"
                  className="ios-row"
                  onClick={() => cycleOption("defaultPayment", ["UPI", "Cash"])}
                >
                  <span className="ios-ico-box tone-blue">
                    <CreditCard size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Default Payment</strong>
                  </div>
                  <span className="ios-val">{settings.defaultPayment}</span>
                  <ChevronRight size={15} className="ios-chev" />
                </button>

                <button
                  type="button"
                  className="ios-row"
                  onClick={() => cycleOption("defaultGst", [0, 5, 12, 18])}
                >
                  <span className="ios-ico-box tone-slate">
                    <Percent size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Default GST</strong>
                  </div>
                  <span className="ios-val">{settings.defaultGst}%</span>
                  <ChevronRight size={15} className="ios-chev" />
                </button>

                <button
                  type="button"
                  className="ios-row"
                  onClick={() => cycleOption("defaultDiscount", [0, 5, 10, 15])}
                >
                  <span className="ios-ico-box tone-slate">
                    <Tag size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Default Discount</strong>
                  </div>
                  <span className="ios-val">{settings.defaultDiscount}%</span>
                  <ChevronRight size={15} className="ios-chev" />
                </button>

                <IosToggleRow
                  icon={Sparkles}
                  tone="rose"
                  label="Round Off Total"
                  checked={Boolean(settings.roundOffTotal)}
                  onChange={(v) => set({ roundOffTotal: v })}
                />

                <IosToggleRow
                  icon={Printer}
                  tone="slate"
                  label="Auto-Print on Save"
                  checked={Boolean(settings.autoPrintOnSave)}
                  onChange={(v) => set({ autoPrintOnSave: v })}
                />

                <IosToggleRow
                  icon={LayoutGrid}
                  tone="blue"
                  label="Seasonal Cards"
                  checked={settings.showSeasonalStrip !== false}
                  onChange={(v) => set({ showSeasonalStrip: v })}
                />

                <IosToggleRow
                  icon={Tag}
                  tone="green"
                  label="Offer Suggestions"
                  checked={settings.showOffersStrip !== false}
                  onChange={(v) => set({ showOffersStrip: v })}
                />
              </div>

              {/* SECTION 3: INVENTORY ALERTS */}
              <div className="ios-sec-lbl">INVENTORY &amp; ALERTS</div>
              <div className="ios-card">
                <div className="ios-row no-tap">
                  <span className="ios-ico-box tone-amber">
                    <AlertTriangle size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Low Stock Limit</strong>
                  </div>
                  <div className="ios-stepper">
                    <button
                      type="button"
                      onClick={() =>
                        set({ lowStockLimit: Math.max(5, Number(settings.lowStockLimit || 20) - 5) })
                      }
                    >
                      −
                    </button>
                    <strong>{settings.lowStockLimit}</strong>
                    <button
                      type="button"
                      onClick={() =>
                        set({ lowStockLimit: Math.min(100, Number(settings.lowStockLimit || 20) + 5) })
                      }
                    >
                      +
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="ios-row"
                  onClick={() => cycleOption("expiryAlertDays", [15, 30, 45, 60])}
                >
                  <span className="ios-ico-box tone-slate">
                    <Clock size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Expiry Window</strong>
                  </div>
                  <span className="ios-val">{settings.expiryAlertDays} Days</span>
                  <ChevronRight size={15} className="ios-chev" />
                </button>
              </div>

              {/* SECTION 3B: CATEGORIES & DEPARTMENTS (Synced Across All Pages) */}
              <div className="ios-sec-lbl">CATEGORIES &amp; DEPARTMENTS</div>
              <div className="ios-card">
                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setManageCatsOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-green">
                    <FolderPlus size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Manage Categories</strong>
                  </div>
                  <span className="ios-val">{categories.length} active</span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${manageCatsOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {manageCatsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in">
                        <input
                          ref={rowFileInputRef}
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={handleRowCatFilePick}
                        />
                        <div className="ios-cat-list">
                          {categories.map((cat, idx) => {
                            const skuCount = products.filter((p) => p.group === cat.id).length;
                            const isBusy = catRowLookupId === cat.id;
                            return (
                              <div key={cat.id} className="ios-sc-row ios-cat-pro-row">
                                <button
                                  type="button"
                                  className="ios-cat-thumb-btn"
                                  title="Tap to upload category photo"
                                  onClick={() => {
                                    setRowUploadTargetId(cat.id);
                                    rowFileInputRef.current?.click();
                                  }}
                                >
                                  <img
                                    src={cat.images?.[0] || "/images/chips.jpg"}
                                    alt=""
                                    className="ios-cat-thumb"
                                  />
                                  <span className="ios-cat-thumb-ov">
                                    <Upload size={9} />
                                  </span>
                                </button>
                                <input
                                  type="text"
                                  className="ios-sc-input"
                                  value={cat.title}
                                  onChange={(e) =>
                                    onUpdateCategory && onUpdateCategory(cat.id, { title: e.target.value })
                                  }
                                />
                                <span className="ios-cat-cnt">{skuCount}</span>
                                <div className="ios-sc-acts">
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === 0}
                                    title="Move up"
                                    onClick={() => {
                                      if (!onReorderCategories || idx === 0) return;
                                      const copy = categories.slice();
                                      [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
                                      onReorderCategories(copy);
                                    }}
                                  >
                                    <ChevronUp size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === categories.length - 1}
                                    title="Move down"
                                    onClick={() => {
                                      if (!onReorderCategories || idx >= categories.length - 1) return;
                                      const copy = categories.slice();
                                      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                                      onReorderCategories(copy);
                                    }}
                                  >
                                    <ChevronDown size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="ios-sc-btn on"
                                    disabled={Boolean(catRowLookupId)}
                                    title="Auto-find best photo"
                                    onClick={() => handleAutoFindExistingCat(cat)}
                                  >
                                    {isBusy ? <Loader2 size={10} className="img-spin" /> : <Sparkles size={10} />}
                                  </button>
                                  {categories.length > 1 && (
                                    <button
                                      type="button"
                                      className="ios-cat-del"
                                      title={`Remove ${cat.title}`}
                                      onClick={() => onDeleteCategory && onDeleteCategory(cat.id)}
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <label style={{ marginTop: 6 }}>Add New Category</label>
                        <div className="ios-cat-add-row">
                          <input
                            type="text"
                            placeholder="e.g. Drinks, Frozen, Toys"
                            value={newCatName}
                            onChange={(e) => setNewCatName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCreateCategory();
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="ios-cat-add-btn"
                            disabled={catLookupLoading}
                            onClick={handleCreateCategory}
                          >
                            {catLookupLoading ? (
                              <Loader2 size={12} className="img-spin" />
                            ) : (
                              "Add"
                            )}
                          </button>
                        </div>

                        {(() => {
                          const previewMatch = matchLocalProductImage(newCatName, "", categories);
                          const previewSrc = newCatImg.trim() || previewMatch.url;
                          const badgeTxt = newCatImg.trim()
                            ? catImgSource || "Custom"
                            : catLookupLoading
                              ? "Searching..."
                              : newCatName.trim()
                                ? "Auto Web"
                                : "Auto";
                          return (
                            <div className="ios-cat-img-oneline" title={`Photo mode: ${badgeTxt}`}>
                              <div className="ios-cat-one-thumb">
                                <img
                                  src={previewSrc}
                                  alt=""
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = previewMatch.url;
                                  }}
                                />
                                {newCatImg.trim() && (
                                  <button
                                    type="button"
                                    className="img-thumb-clear"
                                    title="Clear photo (use auto)"
                                    onClick={() => {
                                      setNewCatImg("");
                                      setCatImgSource("");
                                    }}
                                  >
                                    <X size={8} />
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                className="ios-cat-one-input"
                                placeholder="Image URL (auto if blank)"
                                value={newCatImg.startsWith("data:") ? "" : newCatImg}
                                onChange={(e) => {
                                  setNewCatImg(e.target.value);
                                  setCatImgSource(e.target.value.trim() ? "URL" : "");
                                }}
                              />
                              <input
                                ref={catFileInputRef}
                                type="file"
                                accept="image/*"
                                style={{ display: "none" }}
                                onChange={handleCatFilePick}
                              />
                              <button
                                type="button"
                                className="ios-cat-one-btn upload"
                                onClick={() => catFileInputRef.current?.click()}
                                title="Upload photo"
                                aria-label="Upload photo"
                              >
                                <Upload size={12} />
                              </button>
                              <button
                                type="button"
                                className="ios-cat-one-btn auto"
                                disabled={catLookupLoading}
                                onClick={handleAutoFindNewCatImage}
                                title={`Auto-find best photo (${badgeTxt})`}
                              >
                                {catLookupLoading ? (
                                  <Loader2 size={11} className="img-spin" />
                                ) : (
                                  <Sparkles size={11} />
                                )}
                                <span>Auto</span>
                              </button>
                            </div>
                          );
                        })()}

                        <div className="ios-img-swatches">
                          {CATEGORY_IMG_CHOICES.map((src) => (
                            <button
                              key={src}
                              type="button"
                              className={`ios-swatch ${newCatImg === src ? "active" : ""}`}
                              onClick={() => {
                                setNewCatImg(src);
                                setCatImgSource("Swatch");
                              }}
                            >
                              <img src={src} alt="" />
                            </button>
                          ))}
                        </div>

                        {onResetCategories && (
                          <button
                            type="button"
                            className="ios-cat-reset-link"
                            onClick={onResetCategories}
                          >
                            Restore default categories
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setManageTabsOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-purple">
                    <Sparkles size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Manage Home Tabs</strong>
                  </div>
                  <span className="ios-val">{homeTabs.length} active</span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${manageTabsOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {manageTabsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in">
                        <div className="ios-cat-list">
                          {homeTabs.map((tab) => {
                            const isDefault = tab.id === "all";
                            const itemCount = isDefault
                              ? products.length
                              : products.filter((p) => p.tab === tab.id).length;
                            return (
                              <div key={tab.id} className="ios-cat-row">
                                <img
                                  src={tab.icon || "/icons/all.svg"}
                                  alt=""
                                  className="ios-cat-thumb"
                                  style={{ objectFit: "contain", padding: 3, background: "#f8fafc" }}
                                />
                                <strong className="ios-cat-name">{tab.label}</strong>
                                <span className="ios-cat-cnt">{itemCount}</span>
                                {!isDefault ? (
                                  <button
                                    type="button"
                                    className="ios-cat-del"
                                    title={`Remove ${tab.label}`}
                                    onClick={() => onDeleteHomeTab && onDeleteHomeTab(tab.id)}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                ) : (
                                  <span className="ios-tab-lock">All</span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <label style={{ marginTop: 4 }}>Add New Home Tab</label>
                        <div className="ios-cat-add-row">
                          <input
                            type="text"
                            placeholder="e.g. Diwali, Summer, Kids"
                            value={newTabName}
                            onChange={(e) => setNewTabName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                const clean = newTabName.trim();
                                if (!clean || !onAddHomeTab) return;
                                onAddHomeTab({ label: clean, icon: newTabIcon });
                                setNewTabName("");
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="ios-cat-add-btn"
                            onClick={() => {
                              const clean = newTabName.trim();
                              if (!clean || !onAddHomeTab) return;
                              onAddHomeTab({ label: clean, icon: newTabIcon });
                              setNewTabName("");
                            }}
                          >
                            Add
                          </button>
                        </div>

                        <div className="ios-img-swatches">
                          {HOME_TAB_ICON_CHOICES.map((src) => (
                            <button
                              key={src}
                              type="button"
                              className={`ios-swatch ${newTabIcon === src ? "active" : ""}`}
                              onClick={() => setNewTabIcon(src)}
                            >
                              <img src={src} alt="" style={{ objectFit: "contain", padding: 3, background: "#f8fafc" }} />
                            </button>
                          ))}
                        </div>

                        {onResetHomeTabs && (
                          <button
                            type="button"
                            className="ios-cat-reset-link"
                            onClick={onResetHomeTabs}
                          >
                            Restore default tabs
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SECTION 3C: HOME, BILLS & REPORTS LAYOUT */}
              <div className="ios-sec-lbl">PAGES &amp; LAYOUT</div>
              <div className="ios-card">
                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setManageHomeOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-amber">
                    <Home size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Manage Home Containers</strong>
                  </div>
                  <span className="ios-val">
                    {homeSectionsCfg.filter((s) => s.visible !== false).length}/{homeSectionsCfg.length}
                  </span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${manageHomeOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {manageHomeOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in">
                        <div className="ios-cat-list">
                          {homeSectionsCfg.map((sec, idx) => {
                            const isVis = sec.visible !== false;
                            return (
                              <div key={sec.id} className={`ios-sc-row ${isVis ? "" : "muted"}`}>
                                <span className="ios-ico-box tone-amber ios-sc-ico">
                                  <Home size={11} strokeWidth={2.2} />
                                </span>
                                <input
                                  type="text"
                                  className="ios-sc-input"
                                  value={sec.label}
                                  onChange={(e) => {
                                    if (!onUpdateHomeSections) return;
                                    onUpdateHomeSections(
                                      homeSectionsCfg.map((s) =>
                                        s.id === sec.id ? { ...s, label: e.target.value } : s
                                      )
                                    );
                                  }}
                                />
                                <div className="ios-sc-acts">
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === 0}
                                    title="Move up"
                                    onClick={() => {
                                      if (!onUpdateHomeSections || idx === 0) return;
                                      const copy = homeSectionsCfg.slice();
                                      [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
                                      onUpdateHomeSections(copy);
                                    }}
                                  >
                                    <ChevronUp size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === homeSectionsCfg.length - 1}
                                    title="Move down"
                                    onClick={() => {
                                      if (!onUpdateHomeSections || idx >= homeSectionsCfg.length - 1) return;
                                      const copy = homeSectionsCfg.slice();
                                      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                                      onUpdateHomeSections(copy);
                                    }}
                                  >
                                    <ChevronDown size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className={`ios-sc-btn ${isVis ? "on" : ""}`}
                                    title={isVis ? "Hide container" : "Show container"}
                                    onClick={() => {
                                      if (!onUpdateHomeSections) return;
                                      onUpdateHomeSections(
                                        homeSectionsCfg.map((s) =>
                                          s.id === sec.id ? { ...s, visible: !isVis } : s
                                        )
                                      );
                                    }}
                                  >
                                    {isVis ? <Eye size={11} /> : <EyeOff size={11} />}
                                  </button>
                                  {homeSectionsCfg.length > 1 && (
                                    <button
                                      type="button"
                                      className="ios-cat-del"
                                      title={`Remove ${sec.label}`}
                                      onClick={() => {
                                        if (!onUpdateHomeSections) return;
                                        onUpdateHomeSections(
                                          homeSectionsCfg.filter((s) => s.id !== sec.id)
                                        );
                                      }}
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <label style={{ marginTop: 4 }}>Add New Home Container</label>
                        <div className="ios-cat-add-row">
                          <input
                            type="text"
                            placeholder="e.g. Daily Essentials, Deals"
                            value={newHomeSecTitle}
                            onChange={(e) => setNewHomeSecTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                const clean = newHomeSecTitle.trim();
                                if (!clean || !onUpdateHomeSections) return;
                                onUpdateHomeSections([
                                  ...homeSectionsCfg,
                                  {
                                    id: `hc-${Date.now()}`,
                                    label: clean,
                                    visible: true,
                                    custom: true,
                                    group: newHomeSecGroup
                                  }
                                ]);
                                setNewHomeSecTitle("");
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="ios-cat-add-btn"
                            onClick={() => {
                              const clean = newHomeSecTitle.trim();
                              if (!clean || !onUpdateHomeSections) return;
                              onUpdateHomeSections([
                                ...homeSectionsCfg,
                                {
                                  id: `hc-${Date.now()}`,
                                  label: clean,
                                  visible: true,
                                  custom: true,
                                  group: newHomeSecGroup
                                }
                              ]);
                              setNewHomeSecTitle("");
                            }}
                          >
                            Add
                          </button>
                        </div>
                        <select
                          className="ios-sc-select"
                          style={{ width: "100%" }}
                          value={newHomeSecGroup}
                          onChange={(e) => setNewHomeSecGroup(e.target.value)}
                        >
                          <option value="all">Show: All Store Items</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              Show: {c.title}
                            </option>
                          ))}
                        </select>

                        {onResetHomeSections && (
                          <button
                            type="button"
                            className="ios-cat-reset-link"
                            onClick={onResetHomeSections}
                          >
                            Restore default home layout
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setManageBillsOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-blue">
                    <Receipt size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Manage Bills Tabs</strong>
                  </div>
                  <span className="ios-val">
                    {billsRailCfg.filter((r) => r.visible !== false || r.id === "all").length}/{billsRailCfg.length}
                  </span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${manageBillsOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {manageBillsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in">
                        <div className="ios-cat-list">
                          {billsRailCfg.map((item, idx) => {
                            const locked = item.id === "all";
                            const isVis = locked || item.visible !== false;
                            return (
                              <div key={item.id} className={`ios-sc-row ${isVis ? "" : "muted"}`}>
                                <img
                                  src={item.img || "/icons/bill-all-3d.png"}
                                  alt=""
                                  className="ios-cat-thumb"
                                  style={{ objectFit: "contain", padding: 2, background: "#f8fafc" }}
                                />
                                <input
                                  type="text"
                                  className="ios-sc-input"
                                  value={item.label}
                                  onChange={(e) => {
                                    if (!onUpdateBillsRail) return;
                                    onUpdateBillsRail(
                                      billsRailCfg.map((r) =>
                                        r.id === item.id ? { ...r, label: e.target.value } : r
                                      )
                                    );
                                  }}
                                />
                                <div className="ios-sc-acts">
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === 0}
                                    title="Move up"
                                    onClick={() => {
                                      if (!onUpdateBillsRail || idx === 0) return;
                                      const copy = billsRailCfg.slice();
                                      [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
                                      onUpdateBillsRail(copy);
                                    }}
                                  >
                                    <ChevronUp size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === billsRailCfg.length - 1}
                                    title="Move down"
                                    onClick={() => {
                                      if (!onUpdateBillsRail || idx >= billsRailCfg.length - 1) return;
                                      const copy = billsRailCfg.slice();
                                      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                                      onUpdateBillsRail(copy);
                                    }}
                                  >
                                    <ChevronDown size={11} />
                                  </button>
                                  {locked ? (
                                    <span className="ios-tab-lock">All</span>
                                  ) : (
                                    <button
                                      type="button"
                                      className={`ios-sc-btn ${isVis ? "on" : ""}`}
                                      title={isVis ? "Hide tab" : "Show tab"}
                                      onClick={() => {
                                        if (!onUpdateBillsRail) return;
                                        onUpdateBillsRail(
                                          billsRailCfg.map((r) =>
                                            r.id === item.id ? { ...r, visible: !isVis } : r
                                          )
                                        );
                                      }}
                                    >
                                      {isVis ? <Eye size={11} /> : <EyeOff size={11} />}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {onResetBillsRail && (
                          <button
                            type="button"
                            className="ios-cat-reset-link"
                            onClick={onResetBillsRail}
                          >
                            Restore default bills tabs
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setManageReportsOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-green">
                    <BarChart3 size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Manage Reports Sections</strong>
                  </div>
                  <span className="ios-val">
                    {reportSectionsCfg.filter((s) => s.visible !== false).length}/{reportSectionsCfg.length}
                  </span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${manageReportsOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {manageReportsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in">
                        <div className="ios-cat-list">
                          {reportSectionsCfg.map((sec, idx) => {
                            const isVis = sec.visible !== false;
                            return (
                              <div key={sec.id} className={`ios-sc-row ${isVis ? "" : "muted"}`}>
                                <span className="ios-ico-box tone-green ios-sc-ico">
                                  <BarChart3 size={11} strokeWidth={2.2} />
                                </span>
                                <input
                                  type="text"
                                  className="ios-sc-input"
                                  value={sec.label}
                                  onChange={(e) => {
                                    if (!onUpdateReportSections) return;
                                    onUpdateReportSections(
                                      reportSectionsCfg.map((s) =>
                                        s.id === sec.id ? { ...s, label: e.target.value } : s
                                      )
                                    );
                                  }}
                                />
                                <div className="ios-sc-acts">
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === 0}
                                    title="Move up"
                                    onClick={() => {
                                      if (!onUpdateReportSections || idx === 0) return;
                                      const copy = reportSectionsCfg.slice();
                                      [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
                                      onUpdateReportSections(copy);
                                    }}
                                  >
                                    <ChevronUp size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className="ios-sc-btn"
                                    disabled={idx === reportSectionsCfg.length - 1}
                                    title="Move down"
                                    onClick={() => {
                                      if (!onUpdateReportSections || idx >= reportSectionsCfg.length - 1) return;
                                      const copy = reportSectionsCfg.slice();
                                      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                                      onUpdateReportSections(copy);
                                    }}
                                  >
                                    <ChevronDown size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    className={`ios-sc-btn ${isVis ? "on" : ""}`}
                                    title={isVis ? "Hide section" : "Show section"}
                                    onClick={() => {
                                      if (!onUpdateReportSections) return;
                                      onUpdateReportSections(
                                        reportSectionsCfg.map((s) =>
                                          s.id === sec.id ? { ...s, visible: !isVis } : s
                                        )
                                      );
                                    }}
                                  >
                                    {isVis ? <Eye size={11} /> : <EyeOff size={11} />}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {onResetReportSections && (
                          <button
                            type="button"
                            className="ios-cat-reset-link"
                            onClick={onResetReportSections}
                          >
                            Restore default reports layout
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SECTION 4: QUICK SHORTCUTS & BACKUP */}
              <div className="ios-sec-lbl">SHORTCUTS &amp; DATA</div>
              <div className="ios-card">
                {shortcuts
                  .filter((sc) => sc.visible !== false)
                  .map((sc) => {
                    const Icon = SHORTCUT_ICON_MAP[sc.target] || Home;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        className="ios-row"
                        onClick={() => {
                          onClose();
                          runShortcutTarget(sc.target);
                        }}
                      >
                        <span className={`ios-ico-box tone-${sc.tone || "slate"}`}>
                          <Icon size={15} strokeWidth={2} />
                        </span>
                        <div className="ios-row-txt">
                          <strong>{sc.label}</strong>
                        </div>
                        <ChevronRight size={15} className="ios-chev" />
                      </button>
                    );
                  })}

                <button
                  type="button"
                  className="ios-row"
                  onClick={() => setEmailBackupOpen((v) => !v)}
                >
                  <span className="ios-ico-box tone-green">
                    <Cloud size={15} strokeWidth={2.1} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Store Backup</strong>
                  </div>
                  <span className="ios-val">
                    {lastBackupAt ? "Synced" : backupEmail ? "Ready" : "Set up"}
                  </span>
                  <ChevronRight
                    size={15}
                    className={`ios-chev ${emailBackupOpen ? "rot" : ""}`}
                  />
                </button>

                <AnimatePresence>
                  {emailBackupOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="ios-subform"
                    >
                      <div className="ios-subform-in wa-bkp-pro">
                        <div className="wa-bkp-hero">
                          <div className="wa-bkp-hero-top">
                            <span className={`wa-bkp-ico ${lastBackupAt ? "synced" : ""}`}>
                              <Cloud size={17} strokeWidth={2.2} />
                            </span>
                            <div className="wa-bkp-info">
                              <div className="wa-bkp-title-row">
                                <strong>Full Store Backup</strong>
                                <span className={`wa-bkp-dot-pill ${lastBackupAt ? "ok" : "warn"}`}>
                                  <i /> {lastBackupAt ? "Protected" : "Pending"}
                                </span>
                              </div>
                              <span className="wa-bkp-time">
                                Last backup: <b>{lastBackupAt || "Never"}</b>
                              </span>
                            </div>
                          </div>

                          <div className="wa-bkp-stats">
                            <div>
                              <strong>{products.length}</strong>
                              <span>Items</span>
                            </div>
                            <div>
                              <strong>{stats?.billCount ?? 0}</strong>
                              <span>Bills</span>
                            </div>
                            <div>
                              <strong>{categories.length}</strong>
                              <span>Depts</span>
                            </div>
                          </div>
                        </div>

                        <div className="wa-bkp-field">
                          <label>Backup Account (Email)</label>
                          <div className="wa-bkp-email-row">
                            <Mail size={13} className="wa-mail-ico" />
                            <input
                              type="email"
                              placeholder="yourstore@gmail.com"
                              value={backupEmail}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBackupEmail(val);
                                try {
                                  localStorage.setItem("poumon_backup_email", val);
                                } catch {
                                  // ignore storage errors
                                }
                              }}
                            />
                            {backupEmail.includes("@") && backupEmail.includes(".") && (
                              <Check size={13} className="wa-mail-ok" />
                            )}
                          </div>
                        </div>

                        <div className="wa-bkp-seg-wrap">
                          <span className="wa-bkp-seg-lbl">Auto Backup</span>
                          <div className="wa-bkp-seg">
                            {["Off", "Daily", "Weekly"].map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                className={autoBackupFreq === opt ? "active" : ""}
                                onClick={() => {
                                  setAutoBackupFreq(opt);
                                  try {
                                    localStorage.setItem("poumon_auto_backup_freq", opt);
                                  } catch {
                                    // ignore storage errors
                                  }
                                }}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="wa-bkp-primary-btn"
                          disabled={backingUp}
                          onClick={() => {
                            if (backingUp) return;
                            setBackingUp(true);
                            setBackupStatus("Backing up all store data...");
                            setTimeout(() => {
                              const snap = onGetFullBackup ? onGetFullBackup() : null;
                              if (snap) {
                                try {
                                  localStorage.setItem("poumon_whatsapp_backup_latest", JSON.stringify(snap));
                                } catch {
                                  // ignore storage quota errors
                                }
                              }
                              onExportBackup && onExportBackup("json");
                              const ts = new Date().toLocaleString([], {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit"
                              });
                              setLastBackupAt(ts);
                              try {
                                localStorage.setItem("poumon_last_backup_at", ts);
                              } catch {
                                // ignore storage errors
                              }
                              const email = backupEmail.trim();
                              if (email) {
                                const todayIso = new Date().toISOString().slice(0, 10);
                                const s = snap?.summary || {};
                                const subject = `${settings.storeName || "Poumon Mini Mall"} — Full Store Backup (${todayIso})`;
                                const body = [
                                  `Store: ${settings.storeName || "Poumon Mini Mall"}`,
                                  `Backup Time: ${ts}`,
                                  `Items: ${s.products ?? products.length} | Walk-In Bills: ${s.walkInBills ?? stats?.billCount ?? 0} | Stock-In: ${s.stockInBills ?? 0} | Online: ${s.onlineBills ?? 0}`,
                                  `Income: Rs.${s.totalIncome ?? stats?.totalIncome ?? 0} | GST: Rs.${s.totalGst ?? 0} | Profit: Rs.${s.netProfit ?? 0}`,
                                  "",
                                  `Attached file saved on device: poumon-full-db-backup-${todayIso}.json`
                                ].join("\n");
                                window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                              }
                              setBackingUp(false);
                              setBackupStatus(email ? "Backup saved & Email ready!" : "Full store backup saved!");
                            }, 380);
                          }}
                        >
                          {backingUp ? (
                            <>
                              <Loader2 size={14} className="img-spin" /> Backing up...
                            </>
                          ) : (
                            <>
                              <Cloud size={14} strokeWidth={2.3} /> BACK UP NOW
                            </>
                          )}
                        </button>

                        <input
                          ref={restoreInputRef}
                          type="file"
                          accept=".json,application/json"
                          style={{ display: "none" }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file || !onImportFullBackup) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              const ok = onImportFullBackup(String(reader.result || ""));
                              setBackupStatus(ok ? "Store restored successfully!" : "Backup file invalid");
                            };
                            reader.readAsText(file);
                            e.target.value = "";
                          }}
                        />
                        <div className="wa-bkp-foot">
                          <button
                            type="button"
                            className="wa-bkp-restore-link"
                            onClick={() => {
                              const saved = localStorage.getItem("poumon_whatsapp_backup_latest");
                              if (saved && onImportFullBackup) {
                                const ok = onImportFullBackup(saved);
                                setBackupStatus(ok ? "Restored from last backup!" : "Restore failed");
                              } else {
                                restoreInputRef.current?.click();
                              }
                            }}
                          >
                            <RotateCcw size={11} /> Restore Backup
                          </button>
                          <button
                            type="button"
                            className="wa-bkp-restore-link muted"
                            onClick={() => restoreInputRef.current?.click()}
                          >
                            <Upload size={11} /> Import File
                          </button>
                        </div>

                        {backupStatus && (
                          <div className="wa-bkp-status">{backupStatus}</div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SECTION 5: STANDALONE ACTION CARDS */}
              <div className="ios-card ios-action-card">
                <button
                  type="button"
                  className="ios-row"
                  onClick={() => {
                    if (!confirmResetSettings) {
                      setConfirmResetSettings(true);
                      return;
                    }
                    onResetSettings();
                    setConfirmResetSettings(false);
                  }}
                >
                  <span className="ios-ico-box tone-rose">
                    <RotateCcw size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong className="ios-red">
                      {confirmResetSettings ? "Tap again to confirm reset" : "Reset Settings to Default"}
                    </strong>
                  </div>
                  <ChevronRight size={15} className="ios-chev red" />
                </button>
              </div>

              {/* SECTION 6: HELP & SUPPORT */}
              <div className="ios-sec-lbl">HELP &amp; SUPPORT</div>
              <div className="ios-card">
                <a
                  href="mailto:deyaniketh320@gmail.com?subject=Poumon%20Mini%20Mall%20POS%20Support"
                  className="ios-row ios-support-link"
                >
                  <span className="ios-ico-box tone-blue">
                    <Mail size={15} strokeWidth={2} />
                  </span>
                  <div className="ios-row-txt">
                    <strong>Help &amp; Support</strong>
                    <span className="ios-support-sub">Aniketh Dey · deyaniketh320@gmail.com</span>
                  </div>
                  <ChevronRight size={15} className="ios-chev" />
                </a>
              </div>

              <footer className="ios-foot">
                <div className="ios-foot-lock">
                  <Lock size={10} />
                  <span>
                    {sqliteStatus?.online
                      ? `Local SQLite Active · ${sqliteStatus.file || "data/poumon.db"}`
                      : "Stored locally on device POS Storage"}
                  </span>
                </div>
                <p className="ios-made-by">
                  Made by <strong>Aniketh Dey</strong>
                </p>
                <p>
                  <a href="mailto:deyaniketh320@gmail.com" className="ios-foot-mail">
                    deyaniketh320@gmail.com
                  </a>
                </p>
                <p>PoumonOS Retail v2.6 • Build 2026.12</p>
              </footer>
            </div>
    </>
  );

  if (asPage) {
    return (
      <motion.section
        key="page-profile"
        className="ios-page-view"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
      >
        {innerContent}
      </motion.section>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="ss-overlay no-print"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.aside
            className="ios-drawer"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Settings Sidebar"
          >
            {innerContent}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
