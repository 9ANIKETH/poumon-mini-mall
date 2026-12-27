import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  RotateCcw,
  Printer,
  Plus,
  X,
  ArrowLeft,
  Pencil,
  Search
} from "lucide-react";
import DownloadMenuButton from "./DataTransferBar";
import { downloadDataset, printSectionAsPdf } from "../utils/dataFormats";

export const DEFAULT_BILLS_RAIL = [
  { id: "all", label: "All", img: "/icons/bill-all-3d.png?v=3", tone: "slate", visible: true },
  { id: "walkin", label: "Walk-In", img: "/icons/bill-walkin-3d.png?v=3", tone: "green", visible: true },
  { id: "upi", label: "UPI", img: "/icons/bill-upi-3d.png?v=3", tone: "emerald", visible: true },
  { id: "cash", label: "Cash", img: "/icons/bill-cash-3d.png?v=3", tone: "blue", visible: true },
  { id: "stock-in", label: "Stock-In", img: "/icons/bill-stockin-3d.png?v=3", tone: "indigo", visible: true },
  { id: "online", label: "Online", img: "/icons/bill-online-3d.png?v=3", tone: "purple", visible: true }
];

const PLATFORM_OPTIONS = [
  "Blinkit",
  "Swiggy Instamart",
  "Zepto",
  "Zomato",
  "BigBasket",
  "Amazon Fresh",
  "Flipkart Minutes",
  "JioMart",
  "WhatsApp Order",
  "Website"
];

function getPlatformClass(party = "") {
  const lp = party.toLowerCase();
  if (lp.includes("blinkit")) return "plat-blinkit";
  if (lp.includes("swiggy")) return "plat-swiggy";
  if (lp.includes("zepto")) return "plat-zepto";
  if (lp.includes("zomato")) return "plat-zomato";
  return "plat-default";
}

export default function BillsHub({
  bills,
  stockInBills,
  onlineBills,
  products = [],
  searchQuery = "",
  onReAddBill,
  onViewPdfInvoice,
  onAddStockInBill,
  onAddOnlineBill,
  onNotify,
  railConfig
}) {
  const activeRailItems = useMemo(() => {
    const base = Array.isArray(railConfig) && railConfig.length > 0 ? railConfig : DEFAULT_BILLS_RAIL;
    const vis = base.filter((it) => it.visible !== false || it.id === "all");
    return vis.length > 0 ? vis : DEFAULT_BILLS_RAIL;
  }, [railConfig]);
  const [railFilter, setRailFilter] = useState("all");
  const [selectedBill, setSelectedBill] = useState(null);
  const [showAddSheet, setShowAddSheet] = useState(false);

  useEffect(() => {
    if (!showAddSheet) return undefined;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [showAddSheet]);
  const [platOpen, setPlatOpen] = useState(false);
  const [customPlatforms, setCustomPlatforms] = useState(() => {
    try {
      const saved = localStorage.getItem("poumon_custom_platforms");
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const allPlatforms = useMemo(() => {
    const merged = [...PLATFORM_OPTIONS, ...customPlatforms];
    const seen = new Set();
    return merged
      .filter((p) => {
        const k = String(p || "").trim().toLowerCase();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => a.localeCompare(b));
  }, [customPlatforms]);
  const saveCustomPlatform = (name) => {
    const clean = String(name || "").trim();
    if (!clean) return;
    const exists = allPlatforms.some((p) => p.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      const next = [...customPlatforms, clean];
      setCustomPlatforms(next);
      try {
        localStorage.setItem("poumon_custom_platforms", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }
    setEntryForm((prev) => ({ ...prev, platform: clean }));
    setPlatOpen(false);
  };
  const [entryType, setEntryType] = useState("stock-in");
  const [entryForm, setEntryForm] = useState({
    party: "",
    platform: "Blinkit",
    itemsText: "",
    qtySummary: "",
    subtotal: "",
    gstPercent: 5,
    paymentMode: "UPI"
  });

  // Normalize all 3 bill streams into one unified list for filtering & searching
  const unifiedBills = useMemo(() => {
    const walkIns = bills.map((b) => ({
      ...b,
      kind: "walkin",
      party: b.customer,
      itemsText: Array.isArray(b.items) ? b.items.map((it) => `${it.name} ×${it.qty}`).join(", ") : "",
      qtySummary: `${Array.isArray(b.items) ? b.items.reduce((s, it) => s + (it.qty || 0), 0) : 0} items`,
      sortOrder: 1
    }));

    const stockIns = stockInBills.map((b) => ({
      ...b,
      kind: "stock-in",
      sortOrder: 2
    }));

    const onlines = onlineBills.map((b) => ({
      ...b,
      kind: "online",
      sortOrder: 3
    }));

    return [...walkIns, ...onlines, ...stockIns];
  }, [bills, stockInBills, onlineBills]);

  const counts = useMemo(
    () => ({
      all: unifiedBills.length,
      walkin: bills.length,
      upi: unifiedBills.filter((b) => b.paymentMode === "UPI").length,
      cash: unifiedBills.filter((b) => b.paymentMode === "Cash").length,
      "stock-in": stockInBills.length,
      online: onlineBills.length
    }),
    [unifiedBills, bills, stockInBills, onlineBills]
  );

  const totals = useMemo(() => {
    const walkInSum = bills.reduce((s, b) => s + (b.grandTotal || 0), 0);
    const stockInSum = stockInBills.reduce((s, b) => s + (b.grandTotal || 0), 0);
    const onlineSum = onlineBills.reduce((s, b) => s + (b.grandTotal || 0), 0);
    return { walkInSum, stockInSum, onlineSum };
  }, [bills, stockInBills, onlineBills]);

  const visibleBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedBills.filter((b) => {
      let matchRail = true;
      if (railFilter === "walkin") matchRail = b.kind === "walkin";
      else if (railFilter === "upi") matchRail = b.paymentMode === "UPI";
      else if (railFilter === "cash") matchRail = b.paymentMode === "Cash";
      else if (railFilter === "stock-in") matchRail = b.kind === "stock-in";
      else if (railFilter === "online") matchRail = b.kind === "online";

      if (!matchRail) return false;
      if (!q) return true;
      return (
        (b.billNo || "").toLowerCase().includes(q) ||
        (b.party || "").toLowerCase().includes(q) ||
        (b.itemsText || "").toLowerCase().includes(q) ||
        (b.paymentMode || "").toLowerCase().includes(q)
      );
    });
  }, [unifiedBills, railFilter, searchQuery]);

  const activeRailMeta = activeRailItems.find((r) => r.id === railFilter) || activeRailItems[0] || DEFAULT_BILLS_RAIL[0];

  const handleDownloadFiltered = (fmt) => {
    const exportRows = visibleBills.map((b) => ({
      billNo: b.billNo,
      type: b.kind === "walkin" ? "Walk-In" : b.kind === "stock-in" ? "Stock-In" : "Online",
      date: b.date,
      party: b.party,
      paymentMode: b.paymentMode,
      items: b.itemsText,
      gstTotal: Number((b.gstTotal || 0).toFixed(2)),
      grandTotal: Number((b.grandTotal || 0).toFixed(2))
    }));
    const title = `${activeRailMeta.label} Bills Ledger`;
    downloadDataset(fmt, `poumon-bills-${railFilter}`, exportRows, title);
    if (fmt !== "pdf" && onNotify) onNotify(`Downloaded ${title} (${fmt.toUpperCase()})`);
  };

  const handlePrintSingleBill = (bill) => {
    if (bill.kind === "walkin" && onViewPdfInvoice) {
      onViewPdfInvoice(bill);
      return;
    }
    const label = bill.kind === "stock-in" ? `Stock-In Purchase Bill — ${bill.billNo}` : `Online Dispatch — ${bill.billNo} (${bill.party})`;
    printSectionAsPdf(label, [
      {
        billNo: bill.billNo,
        date: bill.date,
        party: bill.party,
        paymentMode: bill.paymentMode,
        quantity: bill.qtySummary,
        items: bill.itemsText,
        subtotal: bill.subtotal,
        gstTotal: bill.gstTotal,
        grandTotal: bill.grandTotal,
        status: bill.status || (bill.kind === "stock-in" ? "Received" : "Dispatched")
      }
    ]);
  };

  const handleSubmitEntry = (e) => {
    e.preventDefault();
    const sub = Number(entryForm.subtotal);
    if (!sub || sub <= 0) return;
    const gstPct = Number(entryForm.gstPercent) || 0;
    const gstTotal = Math.round(((sub * gstPct) / 100) * 100) / 100;
    const grandTotal = Math.round((sub + gstTotal) * 100) / 100;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    if (entryType === "stock-in") {
      const created = {
        billNo: `SUP-2026-${Math.floor(813 + Math.random() * 180)}`,
        type: "stock-in",
        date: `Today, ${nowTime}`,
        party: entryForm.party.trim() || "Wholesale Supplier",
        paymentMode: entryForm.paymentMode,
        qtySummary: entryForm.qtySummary.trim() || "1 lot",
        itemsText: entryForm.itemsText.trim() || "Bulk stock purchase",
        subtotal: sub,
        gstTotal,
        grandTotal,
        status: "Received"
      };
      onAddStockInBill(created);
      setRailFilter("stock-in");
      if (onNotify) onNotify(`Saved Stock-In bill ${created.billNo}`);
    } else {
      const prefix = entryForm.platform.slice(0, 3).toUpperCase();
      const created = {
        billNo: `${prefix}-2026-${Math.floor(1000 + Math.random() * 8999)}`,
        type: "online",
        date: `Today, ${nowTime}`,
        party: entryForm.platform,
        paymentMode: entryForm.paymentMode,
        qtySummary: entryForm.qtySummary.trim() || "1 order",
        itemsText: entryForm.itemsText.trim() || "Online dispatch items",
        subtotal: sub,
        gstTotal,
        grandTotal,
        status: "Dispatched"
      };
      onAddOnlineBill(created);
      setRailFilter("online");
      if (onNotify) onNotify(`Saved ${entryForm.platform} order ${created.billNo}`);
    }

    setEntryForm({
      party: "",
      platform: "Blinkit",
      itemsText: "",
      qtySummary: "",
      subtotal: "",
      gstPercent: 5,
      paymentMode: "UPI"
    });
    setShowAddSheet(false);
  };

  return (
    <motion.div
      key="page-bills"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="stack-list"
    >
      {/* Unified Header */}
      <div className="section-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ marginBottom: 0, fontSize: 17 }}>All Bills Hub</h2>
          <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>
            Walk-In, Stock-In &amp; Online Platform Ledger
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <DownloadMenuButton label="Export" onDownload={handleDownloadFiltered} />
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            className="solid-sm-btn"
            onClick={() => setShowAddSheet(true)}
          >
            <Plus size={13} /> Entry
          </motion.button>
        </div>
      </div>

      {/* 3-Stream Image-Based Summary Strip */}
      <div className="bills-summary-strip">
        <button
          type="button"
          className={`bs-tile bs-green ${railFilter === "walkin" ? "bs-active" : ""}`}
          onClick={() => setRailFilter(railFilter === "walkin" ? "all" : "walkin")}
        >
          <img src="/icons/bill-walkin-3d.png?v=3" alt="" aria-hidden="true" className="bs-bg-3d" />
          <span className="bs-ico-pill"><img src="/icons/bill-walkin-3d.png?v=3" alt="Walk-In" /></span>
          <span>Walk-In Sales</span>
          <strong>₹{Math.round(totals.walkInSum).toLocaleString("en-IN")}</strong>
          <small>{bills.length} bills</small>
        </button>

        <button
          type="button"
          className={`bs-tile bs-indigo ${railFilter === "stock-in" ? "bs-active" : ""}`}
          onClick={() => setRailFilter(railFilter === "stock-in" ? "all" : "stock-in")}
        >
          <img src="/icons/bill-stockin-3d.png?v=3" alt="" aria-hidden="true" className="bs-bg-3d" />
          <span className="bs-ico-pill"><img src="/icons/bill-stockin-3d.png?v=3" alt="Stock-In" /></span>
          <span>Stock-In Cost</span>
          <strong>₹{Math.round(totals.stockInSum).toLocaleString("en-IN")}</strong>
          <small>{stockInBills.length} bills</small>
        </button>

        <button
          type="button"
          className={`bs-tile bs-purple ${railFilter === "online" ? "bs-active" : ""}`}
          onClick={() => setRailFilter(railFilter === "online" ? "all" : "online")}
        >
          <img src="/icons/bill-online-3d.png?v=3" alt="" aria-hidden="true" className="bs-bg-3d" />
          <span className="bs-ico-pill"><img src="/icons/bill-online-3d.png?v=3" alt="" /></span>
          <span>Online Orders</span>
          <strong>₹{Math.round(totals.onlineSum).toLocaleString("en-IN")}</strong>
          <small>{onlineBills.length} orders</small>
        </button>
      </div>

      {/* Separated Bill Detail View (when any bill card is tapped) */}
      {selectedBill ? (
        <motion.div
          key="bill-detail-page"
          className="bill-detail-view"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ duration: 0.18 }}
        >
          <div className="bdv-nav">
            <button
              type="button"
              className="bdv-back-btn"
              onClick={() => setSelectedBill(null)}
            >
              <ArrowLeft size={15} /> Back to Bills
            </button>
            <span className={`hb-kind-pill pill-${selectedBill.kind}`}>
              {selectedBill.kind === "walkin" ? "WALK-IN" : selectedBill.kind === "stock-in" ? "STOCK-IN" : "ONLINE"}
            </span>
          </div>

          <div className="bdv-card">
            <div className="bdv-head">
              <div>
                <strong className="bdv-no">{selectedBill.billNo}</strong>
                <span className="bdv-date">{selectedBill.date}</span>
              </div>
              <div className="hb-badges">
                {selectedBill.kind === "online" && (
                  <span className={`hb-plat-pill ${getPlatformClass(selectedBill.party)}`}>
                    {selectedBill.party}
                  </span>
                )}
                <span className={`hb-pay-pill ${selectedBill.paymentMode === "UPI" ? "pay-upi" : "pay-cash"}`}>
                  {selectedBill.paymentMode}
                </span>
              </div>
            </div>

            <div className="bdv-party-row">
              <span>
                {selectedBill.kind === "stock-in"
                  ? "Supplier"
                  : selectedBill.kind === "online"
                    ? "Platform"
                    : "Customer"}
              </span>
              <strong>{selectedBill.party}</strong>
            </div>

            <div className="bdv-items-box">
              <div className="bdv-items-head">
                <span>Item</span>
                <span>Qty</span>
                <span>Amt</span>
              </div>
              {Array.isArray(selectedBill.items) && selectedBill.items.length > 0 ? (
                selectedBill.items.map((it, i) => (
                  <div key={`${it.name}-${i}`} className="bdv-item-row">
                    <strong>{it.name}</strong>
                    <span>×{it.qty || 1}</span>
                    <b>₹{((it.price || 0) * (it.qty || 1)).toFixed(2)}</b>
                  </div>
                ))
              ) : (
                <p className="bdv-items-txt">{selectedBill.itemsText}</p>
              )}
            </div>

            <div className="bdv-totals">
              <div>
                <span>
                  {selectedBill.kind === "stock-in" ? "Input GST" : "GST Included"}
                </span>
                <strong>₹{(selectedBill.gstTotal || 0).toFixed(2)}</strong>
              </div>
              {selectedBill.status && (
                <div>
                  <span>Status</span>
                  <strong>{selectedBill.status}</strong>
                </div>
              )}
              <div className="bdv-grand">
                <span>Grand Total</span>
                <strong>₹{(selectedBill.grandTotal || 0).toFixed(2)}</strong>
              </div>
            </div>

            <div className="bdv-actions">
              <button
                type="button"
                className={`hb-btn-solid btn-${selectedBill.kind} bdv-act-btn`}
                onClick={() => handlePrintSingleBill(selectedBill)}
              >
                <Printer size={14} /> Print / PDF
              </button>
              {selectedBill.kind === "walkin" && onReAddBill && (
                <button
                  type="button"
                  className="hb-btn-outline bdv-act-btn"
                  onClick={() => {
                    onReAddBill(selectedBill);
                    setSelectedBill(null);
                  }}
                >
                  <RotateCcw size={13} /> Re-Add
                </button>
              )}
              {selectedBill.kind === "walkin" && onViewPdfInvoice && (
                <button
                  type="button"
                  className="hb-btn-outline bdv-act-btn"
                  onClick={() => {
                    const b = selectedBill;
                    setSelectedBill(null);
                    onViewPdfInvoice(b);
                  }}
                >
                  <Pencil size={13} /> Edit Bill
                </button>
              )}
            </div>
          </div>
        </motion.div>
      ) : (
      /* Split Master-Detail Bills Board */
      <div className="split-bills">
        {/* Left Vertical Filter Rail with 3D Artwork */}
        <aside className="bills-rail" aria-label="Bill Categories">
          {activeRailItems.map((item) => {
            const active = railFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`br-item br-${item.tone} ${active ? "active" : ""}`}
                onClick={() => setRailFilter(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="billsRailBar"
                    className={`br-active-bar bar-${item.tone}`}
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  />
                )}
                <span className={`br-ico-wrap wrap-${item.tone}`}>
                  <img src={item.img} alt="" className="br-3d-img" />
                </span>
                <span className="br-label">{item.label}</span>
                <span className="br-count">{counts[item.id]}</span>
              </button>
            );
          })}
        </aside>

        {/* Right Scrollable Bill Cards Pane */}
        <div className="bills-detail-pane">
          <div className="bills-pane-head">
            <strong>{activeRailMeta.label} Bills ({visibleBills.length})</strong>
            <span>
              ₹{Math.round(visibleBills.reduce((s, b) => s + (b.grandTotal || 0), 0)).toLocaleString("en-IN")}
            </span>
          </div>

          {visibleBills.length === 0 ? (
            <div className="empty-box" style={{ padding: "22px 12px" }}>
              <p style={{ fontSize: 12 }}>No bills match this filter.</p>
              {railFilter !== "all" && (
                <button type="button" className="add-pill" onClick={() => setRailFilter("all")}>
                  Show All Bills
                </button>
              )}
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {visibleBills.map((bill, idx) => {
                const isWalk = bill.kind === "walkin";
                const isStock = bill.kind === "stock-in";
                const isOnline = bill.kind === "online";

                return (
                  <motion.div
                    layout
                    key={`${bill.kind}-${bill.billNo}`}
                    className={`hub-bill-card kind-${bill.kind}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedBill(bill)}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ delay: Math.min(idx * 0.025, 0.16), duration: 0.18 }}
                  >
                    <div className="hb-top">
                      <div className="hb-badges">
                        <span className={`hb-kind-pill pill-${bill.kind}`}>
                          {isWalk ? "WALK-IN" : isStock ? "STOCK-IN" : "ONLINE"}
                        </span>
                        {isOnline && (
                          <span className={`hb-plat-pill ${getPlatformClass(bill.party)}`}>
                            {bill.party}
                          </span>
                        )}
                        <span className={`hb-pay-pill ${bill.paymentMode === "UPI" ? "pay-upi" : "pay-cash"}`}>
                          {bill.paymentMode}
                        </span>
                      </div>
                      <span className="hb-date">{bill.date}</span>
                    </div>

                    <div className="hb-main-row">
                      <div className={`hb-thumb-box thumb-${bill.kind}`}>
                        {isWalk && Array.isArray(bill.items) && bill.items[0] ? (
                          <img
                            src={products.find((p) => p.id === bill.items[0].id)?.image || "/icons/bill-walkin-3d.png?v=3"}
                            alt=""
                            className="hb-thumb-photo"
                          />
                        ) : (
                          <img
                            src={isStock ? "/icons/bill-stockin-3d.png?v=3" : "/icons/bill-online-3d.png?v=3"}
                            alt=""
                            className="hb-thumb-3d"
                          />
                        )}
                      </div>
                      <div className="hb-main">
                        <strong>{bill.billNo}</strong>
                        <span className="hb-party">
                          {isStock ? `Supplier: ${bill.party}` : isOnline ? `Order via ${bill.party}` : bill.party}
                          {bill.qtySummary ? ` • ${bill.qtySummary}` : ""}
                        </span>
                      </div>
                    </div>

                    <p className="hb-items">{bill.itemsText}</p>

                    <div className="hb-foot">
                      <div>
                        <strong className="hb-total">₹{bill.grandTotal.toFixed(2)}</strong>
                        <small className="hb-gst">
                          {isStock
                            ? `Input GST ₹${bill.gstTotal.toFixed(2)} • ${bill.status}`
                            : `Incl. ₹${bill.gstTotal.toFixed(2)} GST`}
                        </small>
                      </div>

                      <div className="hb-actions">
                        {isWalk && (
                          <button
                            type="button"
                            className="hb-btn-outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onReAddBill) onReAddBill(bill);
                            }}
                          >
                            <RotateCcw size={12} /> Re-Add
                          </button>
                        )}
                        <button
                          type="button"
                          className={`hb-btn-solid btn-${bill.kind}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePrintSingleBill(bill);
                          }}
                        >
                          <Printer size={12} /> PDF
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </div>
      )}

      {/* Add Stock-In / Online Dispatch Bill Bottom Sheet */}
      <AnimatePresence>
        {showAddSheet && (
          <motion.div
            className="sheet-overlay no-print"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddSheet(false)}
          >
            <motion.form
              className="bottom-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitEntry}
            >
              <div className="sheet-header">
                <div className="sheet-handle" />
                <div className="modal-head" style={{ marginBottom: 4 }}>
                  <div>
                    <h3 className="sheet-title">Add Stock-In / Online Bill</h3>
                    <span className="sheet-subtitle">Record supplier deliveries or online dispatch</span>
                  </div>
                  <button type="button" className="sheet-close" onClick={() => setShowAddSheet(false)}>
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="sheet-scroll-body">
                <div className="inv-filter-bar" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 10 }}>
                  {[
                    { id: "stock-in", label: "Stock-In (Supplier)" },
                    { id: "online", label: "Online Platform" }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`inv-filter-pill ${entryType === t.id ? "active" : ""}`}
                      onClick={() => setEntryType(t.id)}
                    >
                      {entryType === t.id && (
                        <motion.span layoutId="entryTypeBg" className="inv-filter-bg" />
                      )}
                      <span className="inv-filter-txt">{t.label}</span>
                    </button>
                  ))}
                </div>

                <div className="pos-ledger-box">
                  <div className="ledger-row-2" style={{ borderTop: "none" }}>
                    <div className="ledger-cell">
                      <label>{entryType === "stock-in" ? "Supplier Name *" : "Platform *"}</label>
                      {entryType === "stock-in" ? (
                        <input
                          required
                          placeholder="e.g. Amul Distributor"
                          value={entryForm.party}
                          onChange={(e) => setEntryForm({ ...entryForm, party: e.target.value })}
                        />
                      ) : (
                        <div className="plat-combo">
                          <div className="plat-combo-in">
                            <Search size={12} className="plat-combo-ico" />
                            <input
                              required
                              type="text"
                              placeholder="Search or add platform..."
                              value={entryForm.platform}
                              onFocus={() => setPlatOpen(true)}
                              onBlur={() => setTimeout(() => setPlatOpen(false), 160)}
                              onChange={(e) => {
                                setEntryForm({ ...entryForm, platform: e.target.value });
                                setPlatOpen(true);
                              }}
                            />
                          </div>
                          {platOpen && (() => {
                            const q = entryForm.platform.trim().toLowerCase();
                            const matches = allPlatforms
                              .filter((pl) => !q || pl.toLowerCase().includes(q))
                              .sort((a, b) => {
                                const aS = q && a.toLowerCase().startsWith(q) ? 0 : 1;
                                const bS = q && b.toLowerCase().startsWith(q) ? 0 : 1;
                                if (aS !== bS) return aS - bS;
                                return a.localeCompare(b);
                              });
                            const exactHit = q && allPlatforms.some((pl) => pl.toLowerCase() === q);
                            return (
                              <div className="plat-combo-dd">
                                {q && !exactHit && (
                                  <button
                                    type="button"
                                    className="plat-dd-item add-new"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      saveCustomPlatform(entryForm.platform);
                                    }}
                                  >
                                    <Plus size={11} /> Add "{entryForm.platform.trim()}"
                                  </button>
                                )}
                                {matches.map((pl) => (
                                  <button
                                    key={pl}
                                    type="button"
                                    className={`plat-dd-item ${entryForm.platform.toLowerCase() === pl.toLowerCase() ? "active" : ""}`}
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setEntryForm({ ...entryForm, platform: pl });
                                      setPlatOpen(false);
                                    }}
                                  >
                                    <span className={`plat-dd-dot ${getPlatformClass(pl)}`} />
                                    {pl}
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                    <div className="ledger-cell">
                      <label>Qty / Boxes</label>
                      <input
                        placeholder={entryType === "stock-in" ? "e.g. 20 boxes" : "e.g. 4 items"}
                        value={entryForm.qtySummary}
                        onChange={(e) => setEntryForm({ ...entryForm, qtySummary: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="ledger-cell ledger-full" style={{ borderTop: "1px solid #e2e8f0" }}>
                    <label>Items Summary *</label>
                    <input
                      required
                      placeholder="e.g. Atta 5kg ×10, Oil 1L ×12"
                      value={entryForm.itemsText}
                      onChange={(e) => setEntryForm({ ...entryForm, itemsText: e.target.value })}
                    />
                  </div>

                  <div className="ledger-row-3">
                    <div className="ledger-cell">
                      <label>Amount ₹ *</label>
                      <input
                        required
                        type="number"
                        min="1"
                        placeholder="1500"
                        value={entryForm.subtotal}
                        onChange={(e) => setEntryForm({ ...entryForm, subtotal: e.target.value })}
                      />
                    </div>
                    <div className="ledger-cell">
                      <label>GST %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={entryForm.gstPercent}
                        onChange={(e) => setEntryForm({ ...entryForm, gstPercent: e.target.value })}
                      />
                    </div>
                    <div className="ledger-cell">
                      <label>Payment Mode</label>
                      <div className="ledger-gst-seg" style={{ gridTemplateColumns: "1fr 1fr" }}>
                        {["UPI", "Cash"].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={entryForm.paymentMode === m ? "active" : ""}
                            onClick={() => setEntryForm({ ...entryForm, paymentMode: m })}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="sheet-footer">
                <motion.button whileTap={{ scale: 0.97 }} type="submit" className="glow-save-btn">
                  <Plus size={15} /> Save {entryType === "stock-in" ? "Stock-In Bill" : "Online Order"}
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
