import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Download,
  Printer,
  Package,
  AlertTriangle
} from "lucide-react";
import StockTrendChart from "./StockTrendChart";
import DownloadMenuButton from "./DataTransferBar";
import { downloadDataset } from "../utils/dataFormats";
import { printCurrentView } from "../utils/mobileExport";

const DEPT_META = [
  { id: "snacks", label: "Snacks & Electronics", img: "/images/chips.jpg" },
  { id: "atta", label: "Atta, Rice & Dal", img: "/images/atta.jpg" },
  { id: "oil", label: "Oil & Masala", img: "/images/oil.jpg" },
  { id: "dairy", label: "Dairy & Bread", img: "/images/milk.jpg" },
  { id: "bakery", label: "Bakery & Biscuits", img: "/images/cookies.jpg" },
  { id: "veg", label: "Veg & Fruits", img: "/images/avocado.jpg" }
];

const TOP_BRANDS = [
  { name: "Amul", cat: "Ice Cream & Dairy", img: "/images/milk.jpg", sellPrice: 4820, costPrice: 3860, sales: "₹4,820", growth: "+18%" },
  { name: "Kwality Wall's", cat: "Ice Cream", img: "/images/chocolate.jpg", sellPrice: 3450, costPrice: 2590, sales: "₹3,450", growth: "+24%" },
  { name: "Lay's", cat: "Chips & Snacks", img: "/images/chips.jpg", sellPrice: 2910, costPrice: 2180, sales: "₹2,910", growth: "+14%" },
  { name: "Aashirvaad", cat: "Atta & Staples", img: "/images/atta.jpg", sellPrice: 5120, costPrice: 4320, sales: "₹5,120", growth: "+11%" },
  { name: "Nescafe", cat: "Coffee & Hot", img: "/images/coffee.jpg", sellPrice: 2640, costPrice: 2060, sales: "₹2,640", growth: "+16%" },
  { name: "Cadbury", cat: "Chocolates", img: "/images/cookies.jpg", sellPrice: 3180, costPrice: 2440, sales: "₹3,180", growth: "+21%" }
];

export const DEFAULT_REPORT_SECTIONS = [
  { id: "summary", label: "Store Summary", visible: true },
  { id: "chart", label: "Live Stock Chart", visible: true },
  { id: "brands", label: "Top Performing Brands", visible: true },
  { id: "kpi", label: "KPI Cards & GST Ledger", visible: true },
  { id: "top_products", label: "Top Selling Products", visible: true },
  { id: "payment", label: "Payment Mode Split", visible: true },
  { id: "departments", label: "Department Sales Breakdown", visible: true },
  { id: "valuation", label: "Store Stock Valuation", visible: true },
  { id: "market", label: "Market Rate vs Store Price", visible: true }
];

export default function ReportsDashboard({
  analytics,
  bills,
  products,
  onExportCSV,
  onNotify,
  externalSearchFocus,
  categories = [],
  settings = {},
  sectionsConfig
}) {
  const activeSections = useMemo(() => {
    const base =
      Array.isArray(sectionsConfig) && sectionsConfig.length > 0
        ? sectionsConfig
        : DEFAULT_REPORT_SECTIONS;
    return base.filter((s) => s.visible !== false);
  }, [sectionsConfig]);
  const secLabel = (id, fallback) => {
    const found = (Array.isArray(sectionsConfig) ? sectionsConfig : DEFAULT_REPORT_SECTIONS).find(
      (s) => s.id === id
    );
    return found?.label?.trim() || fallback;
  };
  const lowLimit = Number(settings.lowStockLimit) || 20;
  const expiryDaysLimit = Number(settings.expiryAlertDays) || 45;
  const [period, setPeriod] = useState("today");
  const [brands, setBrands] = useState(TOP_BRANDS);
  const [selectedBrand, setSelectedBrand] = useState(null);
  const [activeKpi, setActiveKpi] = useState(null);
  const [activePayMode, setActivePayMode] = useState(null);

  useEffect(() => {
    if (!externalSearchFocus) return;
    if (externalSearchFocus.kind === "kpi") {
      setActiveKpi(externalSearchFocus.value);
    } else if (externalSearchFocus.kind === "pay") {
      setActivePayMode(externalSearchFocus.value);
    } else if (externalSearchFocus.kind === "brand") {
      setSelectedBrand(externalSearchFocus.value);
    }
  }, [externalSearchFocus]);

  const toggleKpi = (key) => setActiveKpi((prev) => (prev === key ? null : key));
  const togglePayMode = (mode) => setActivePayMode((prev) => (prev === mode ? null : mode));

  const exportFmt = (fmt, fileBase, rows, title) => {
    downloadDataset(fmt, fileBase, rows, title);
    if (fmt !== "pdf" && onNotify) onNotify(`Downloaded ${title} (${fmt.toUpperCase()})`);
  };

  // Period-consistent KPIs
  const periodMetrics = useMemo(() => {
    if (period === "today") {
      return {
        income: analytics.totalIncome,
        cost: analytics.totalCost,
        profit: analytics.netProfit,
        gst: analytics.totalGst,
        margin: analytics.marginPct,
        billsLabel: `${analytics.billCount} bills today`
      };
    }
    const mult = period === "week" ? 6.8 : 26.5;
    const income = Math.round(analytics.totalIncome * mult);
    const cost = Math.round(analytics.totalCost * mult);
    const gst = Math.round(analytics.totalGst * mult * 100) / 100;
    const profit = Math.round(income - gst - cost);
    const margin = income > 0 ? ((profit / income) * 100).toFixed(1) : "0.0";
    return {
      income,
      cost,
      profit,
      gst,
      margin,
      billsLabel: period === "week" ? "~42 bills this week" : "~178 bills this month"
    };
  }, [period, analytics]);

  // Store Inventory Valuation & Risk Analysis
  const stockStats = useMemo(() => {
    let retailVal = 0;
    let costVal = 0;
    let expiringVal = 0;
    const riskItems = [];

    for (const p of products) {
      const qty = p.stock ?? 20;
      retailVal += p.price * qty;
      costVal += p.cost * qty;
      const isLow = qty <= lowLimit;
      let isExp = false;
      if (p.expiry && p.expiry !== "N/A") {
        const d = new Date(p.expiry);
        if (!Number.isNaN(d.getTime())) {
          const now = new Date();
          now.setHours(0, 0, 0, 0);
          isExp = Math.ceil((d - now) / 86400000) <= expiryDaysLimit;
        }
      }
      if (isExp) expiringVal += p.cost * qty;
      if (isLow || isExp) {
        riskItems.push({ ...p, isLow, isExp });
      }
    }
    return {
      retailVal,
      costVal,
      potentialProfit: retailVal - costVal,
      expiringVal,
      riskItems: riskItems.slice(0, 4),
      totalRiskCount: riskItems.length
    };
  }, [products, lowLimit, expiryDaysLimit]);

  // Top Selling Items (with photos) & Department Breakdown from Bills
  const salesBreakdown = useMemo(() => {
    const activeDepts =
      categories.length > 0
        ? categories.map((c) => ({
            id: c.id,
            label: c.title,
            img: c.images?.[0] || "/images/chips.jpg"
          }))
        : DEPT_META;
    const itemMap = {};
    const deptMap = {};
    for (const d of activeDepts) deptMap[d.id] = 0;

    for (const bill of bills) {
      for (const it of bill.items) {
        const rev = it.price * it.qty;
        const prof = (it.price - (it.cost || Math.round(it.price * 0.78))) * it.qty;
        const prod = products.find((p) => p.id === it.id);

        if (!itemMap[it.name]) {
          itemMap[it.name] = {
            name: it.name,
            qty: 0,
            rev: 0,
            prof: 0,
            image: prod?.image || "/images/chips.jpg",
            sku: prod?.sku || "PM-ITEM"
          };
        }
        itemMap[it.name].qty += it.qty;
        itemMap[it.name].rev += rev;
        itemMap[it.name].prof += prof;

        if (prod && prod.group) {
          deptMap[prod.group] = (deptMap[prod.group] || 0) + rev;
        }
      }
    }

    const topItems = Object.values(itemMap).sort((a, b) => b.rev - a.rev).slice(0, 4);
    const maxDept = Math.max(1, ...Object.values(deptMap));
    const depts = activeDepts.map((d) => ({ ...d, val: deptMap[d.id] || 0 })).sort((a, b) => b.val - a.val);

    return { topItems, depts, maxDept };
  }, [bills, products, categories]);

  // Donut Payment Split (UPI & Cash)
  const upiVal = analytics.payModes.UPI || 0;
  const cashVal = analytics.payModes.Cash || 0;
  const paySum = Math.max(1, upiVal + cashVal);
  const upiPct = Math.round((upiVal / paySum) * 100);
  const cashPct = Math.max(0, 100 - upiPct);

  return (
    <motion.div
      key="page-reports"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="stack-list"
    >
      {/* Top Action Header */}
      <div className="section-head" style={{ marginBottom: 4 }}>
        <div>
          <h2 style={{ fontSize: 17 }}>Store Analytics &amp; Reports</h2>
          <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>Full P&amp;L, GST &amp; Inventory Insights</span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="outline-sm-btn" onClick={() => printCurrentView("Poumon-Reports")}>
            <Printer size={13} /> PDF
          </button>
          <button type="button" className="solid-sm-btn" onClick={onExportCSV}>
            <Download size={13} /> CSV
          </button>
        </div>
      </div>

      {/* Time Filter */}
      <div className="inv-filter-bar" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        {[
          { id: "today", label: "Today (Live)" },
          { id: "week", label: "This Week" },
          { id: "month", label: "This Month" }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`inv-filter-pill ${period === t.id ? "active" : ""}`}
            onClick={() => {
              setPeriod(t.id);
            }}
          >
            {period === t.id && (
              <motion.span
                layoutId="repPeriodBg"
                className="inv-filter-bg"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            )}
            <span className="inv-filter-txt">{t.label}</span>
          </button>
        ))}
      </div>

      {(() => {
        const sectionNodes = {
          summary: (
            <motion.div
              className="ai-insight-card"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <div className="ai-insight-head">
                <span className="ai-badge"><Sparkles size={12} /> {secLabel("summary", "Store Summary")}</span>
                <span className="ai-live-dot">Updated Live</span>
              </div>
              <p className="ai-insight-text">
                <strong>{analytics.billCount} bills</strong> generated today (avg. <strong>₹{Math.round(analytics.totalIncome / Math.max(1, analytics.billCount)).toLocaleString("en-IN")}</strong>/bill).{" "}
                Leading department: <strong>{salesBreakdown.depts[0]?.label || "General"}</strong> at <strong>{periodMetrics.margin}% net margin</strong> ({cashPct}% Cash • {upiPct}% UPI).
              </p>
            </motion.div>
          ),
          chart: (
            <StockTrendChart
              period={period}
              analytics={analytics}
              marginPct={periodMetrics.margin}
              brands={brands}
              products={products}
              selectedBrand={selectedBrand}
              onSelectBrand={(b) => setSelectedBrand(b)}
              onAddBrand={(added) => {
                setBrands((prev) => [added, ...prev.filter((b) => b.name.toLowerCase() !== added.name.toLowerCase())]);
                setSelectedBrand(added);
              }}
            />
          ),
          brands: (
            <div className="report-card">
              <div className="section-head" style={{ marginBottom: 8 }}>
                <h3 style={{ marginBottom: 0 }}>{secLabel("brands", "Top Performing Brands")}</h3>
                <span className="muted-tag">Tap to inspect</span>
              </div>
              <div className="brands-scroll">
                {brands.map((b, idx) => {
                  const isSel = selectedBrand?.name === b.name;
                  return (
                    <motion.button
                      type="button"
                      key={b.name}
                      className={`brand-tile ${isSel ? "brand-tile-active" : ""}`}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.04, duration: 0.25 }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setSelectedBrand(isSel ? null : b);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <img src={b.img} alt={b.name} className="brand-img" />
                      <strong className="brand-name">{b.name}</strong>
                      <span className="brand-cat">{b.cat}</span>
                      <div className="brand-foot">
                        <b>{b.sales}</b>
                        <span className="brand-up">{b.growth}</span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ),
          kpi: (
            <>
              {/* 4 Interactive Image-Based Bento KPI Cards (tap any card to open its inner breakdown) */}
              <div className="kpi-grid">
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.97 }}
          className={`kpi-card kpi-img-card kpi-green kpi-btn-reset ${activeKpi === "income" ? "kpi-green-open" : ""}`}
          onClick={() => toggleKpi("income")}
        >
          <img src="/icons/kpi-income-3d.png" alt="" aria-hidden="true" className="kpi-bg-art" />
          <div className="kpi-top-row">
            <span className="kpi-img-badge badge-green">
              <img src="/icons/kpi-income-3d.png" alt="Total Income" />
            </span>
            <span className="delta-pill up">{activeKpi === "income" ? "Hide ▲" : "▲ +12.4%"}</span>
          </div>
          <span className="kpi-label">Total Income</span>
          <strong className="kpi-val">₹{periodMetrics.income.toLocaleString("en-IN")}</strong>
          <div className="kpi-foot">
            <span className="kpi-sub">{periodMetrics.billsLabel}</span>
            <svg width="52" height="20" viewBox="0 0 52 20" className="kpi-spark">
              <defs><linearGradient id="spG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16a34a" stopOpacity="0.34" /><stop offset="100%" stopColor="#16a34a" stopOpacity="0" /></linearGradient></defs>
              <path d="M1 16 C8 14, 12 11, 18 12 C24 13, 30 7, 38 6 C44 5, 48 3, 51 2 L51 20 L1 20 Z" fill="url(#spG)" />
              <path d="M1 16 C8 14, 12 11, 18 12 C24 13, 30 7, 38 6 C44 5, 48 3, 51 2" fill="none" stroke="#16a34a" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.97 }}
          className={`kpi-card kpi-img-card kpi-red kpi-btn-reset ${activeKpi === "cost" ? "kpi-red-open" : ""}`}
          onClick={() => toggleKpi("cost")}
        >
          <img src="/icons/kpi-loss-3d.png" alt="" aria-hidden="true" className="kpi-bg-art" />
          <div className="kpi-top-row">
            <span className="kpi-img-badge badge-red">
              <img src="/icons/kpi-loss-3d.png" alt="Stock Cost / Loss" />
            </span>
            <span className="delta-pill down">{activeKpi === "cost" ? "Hide ▲" : "▼ -3.1%"}</span>
          </div>
          <span className="kpi-label">Stock Cost / Loss</span>
          <strong className="kpi-val">₹{periodMetrics.cost.toLocaleString("en-IN")}</strong>
          <div className="kpi-foot">
            <span className="kpi-sub">COGS &amp; wastage</span>
            <svg width="52" height="20" viewBox="0 0 52 20" className="kpi-spark">
              <defs><linearGradient id="spR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#dc2626" stopOpacity="0.30" /><stop offset="100%" stopColor="#dc2626" stopOpacity="0" /></linearGradient></defs>
              <path d="M1 4 C8 6, 13 9, 20 8 C28 7, 34 12, 42 14 C47 15, 49 16, 51 17 L51 20 L1 20 Z" fill="url(#spR)" />
              <path d="M1 4 C8 6, 13 9, 20 8 C28 7, 34 12, 42 14 C47 15, 49 16, 51 17" fill="none" stroke="#dc2626" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.97 }}
          className={`kpi-card kpi-img-card kpi-blue kpi-btn-reset ${activeKpi === "profit" ? "kpi-blue-open" : ""}`}
          onClick={() => toggleKpi("profit")}
        >
          <img src="/icons/kpi-profit-3d.png" alt="" aria-hidden="true" className="kpi-bg-art" />
          <div className="kpi-top-row">
            <span className="kpi-img-badge badge-blue">
              <img src="/icons/kpi-profit-3d.png" alt="Net Profit" />
            </span>
            <span className="delta-pill up">{activeKpi === "profit" ? "Hide ▲" : "▲ +8.2%"}</span>
          </div>
          <span className="kpi-label">Net Profit</span>
          <strong className="kpi-val">₹{periodMetrics.profit.toLocaleString("en-IN")}</strong>
          <div className="kpi-foot">
            <span className="kpi-sub">{periodMetrics.margin}% margin</span>
            <svg width="52" height="20" viewBox="0 0 52 20" className="kpi-spark">
              <defs><linearGradient id="spB" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity="0.32" /><stop offset="100%" stopColor="#2563eb" stopOpacity="0" /></linearGradient></defs>
              <path d="M1 15 C9 12, 14 13, 21 10 C28 7, 35 6, 43 4 C47 3, 49 2, 51 2 L51 20 L1 20 Z" fill="url(#spB)" />
              <path d="M1 15 C9 12, 14 13, 21 10 C28 7, 35 6, 43 4 C47 3, 49 2, 51 2" fill="none" stroke="#2563eb" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.97 }}
          className={`kpi-card kpi-img-card kpi-amber kpi-btn-reset ${activeKpi === "gst" ? "kpi-amber-open" : ""}`}
          onClick={() => toggleKpi("gst")}
        >
          <img src="/icons/kpi-gst-3d.png" alt="" aria-hidden="true" className="kpi-bg-art" />
          <div className="kpi-top-row">
            <span className="kpi-img-badge badge-amber">
              <img src="/icons/kpi-gst-3d.png" alt="GST Liability" />
            </span>
            <span className="delta-pill neutral">{activeKpi === "gst" ? "Hide ▲" : "CGST+SGST ▼"}</span>
          </div>
          <span className="kpi-label">GST Liability</span>
          <strong className="kpi-val">₹{periodMetrics.gst.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          <div className="kpi-foot">
            <span className="kpi-sub">Tap for slab ledger</span>
            <svg width="52" height="20" viewBox="0 0 52 20" className="kpi-spark">
              <defs><linearGradient id="spA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d97706" stopOpacity="0.32" /><stop offset="100%" stopColor="#d97706" stopOpacity="0" /></linearGradient></defs>
              <path d="M1 12 C9 10, 16 11, 24 9 C32 7, 40 6, 51 5 L51 20 L1 20 Z" fill="url(#spA)" />
              <path d="M1 12 C9 10, 16 11, 24 9 C32 7, 40 6, 51 5" fill="none" stroke="#d97706" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </div>
        </motion.button>
      </div>

      {/* Inner Breakdown Drawers for ALL 4 KPI Cards */}
      <AnimatePresence mode="wait">
        {activeKpi === "income" && (
          <motion.div
            key="kpi-drawer-income"
            className="report-card kpi-drawer drawer-green"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            <div className="section-head" style={{ marginBottom: 8 }}>
              <h3 style={{ marginBottom: 0 }}>Income Breakdown ({bills.length} Bills)</h3>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <DownloadMenuButton
                  onDownload={(fmt) => exportFmt(fmt, "poumon-income-bills", bills, "Income Bills")}
                />
                <button type="button" className="reset-link" onClick={() => setActiveKpi(null)}>Close ×</button>
              </div>
            </div>
            <div className="drawer-mini-grid">
              <div><span>UPI</span><strong>₹{Math.round(upiVal).toLocaleString("en-IN")}</strong></div>
              <div><span>Cash</span><strong>₹{Math.round(cashVal).toLocaleString("en-IN")}</strong></div>
            </div>
            {bills.map((b) => (
              <div key={b.billNo} className="gst-row">
                <div>
                  <strong style={{ display: "block", fontSize: 11.5 }}>{b.billNo} • {b.customer}</strong>
                  <small style={{ color: "#64748b", fontSize: 10 }}>{b.date} • {b.items.length} items • {b.paymentMode}</small>
                </div>
                <strong style={{ color: "#0c831f" }}>₹{b.grandTotal.toFixed(2)}</strong>
              </div>
            ))}
            <div className="gst-row gst-total-row">
              <span>Period Income ({period.toUpperCase()})</span>
              <strong>₹{periodMetrics.income.toLocaleString("en-IN")}</strong>
            </div>
          </motion.div>
        )}

        {activeKpi === "cost" && (
          <motion.div
            key="kpi-drawer-cost"
            className="report-card kpi-drawer drawer-red"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            <div className="section-head" style={{ marginBottom: 8 }}>
              <h3 style={{ marginBottom: 0 }}>Stock Cost &amp; Loss Details</h3>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <DownloadMenuButton
                  onDownload={(fmt) =>
                    exportFmt(
                      fmt,
                      "poumon-stock-cost-loss",
                      stockStats.riskItems.map((r) => ({
                        sku: r.sku,
                        name: r.name,
                        stock: r.stock,
                        cost: r.cost,
                        expiry: r.expiry,
                        status: r.isLow ? "Low Stock" : "Expiring Soon"
                      })),
                      "Stock Cost & Loss"
                    )
                  }
                />
                <button type="button" className="reset-link" style={{ color: "#dc2626" }} onClick={() => setActiveKpi(null)}>Close ×</button>
              </div>
            </div>
            <div className="gst-row">
              <span>COGS (Sold Items Cost)</span>
              <strong>₹{periodMetrics.cost.toLocaleString("en-IN")}</strong>
            </div>
            <div className="gst-row">
              <span>Expiring Stock Value at Risk</span>
              <strong style={{ color: "#dc2626" }}>₹{stockStats.expiringVal.toLocaleString("en-IN")}</strong>
            </div>
            <div className="gst-row">
              <span>Low-Stock / Attention Items</span>
              <strong>{stockStats.totalRiskCount} items</strong>
            </div>
            {stockStats.riskItems.length > 0 && (
              <div className="risk-thumbs" style={{ marginTop: 8 }}>
                {stockStats.riskItems.map((r) => (
                  <div key={r.id} className="risk-chip">
                    <img src={r.image} alt={r.name} />
                    <div>
                      <strong>{r.name}</strong>
                      <span>{r.isLow ? `${r.stock} pcs left` : `Exp ${r.expiry}`}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activeKpi === "profit" && (
          <motion.div
            key="kpi-drawer-profit"
            className="report-card kpi-drawer drawer-blue"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            <div className="section-head" style={{ marginBottom: 8 }}>
              <h3 style={{ marginBottom: 0 }}>Net Profit &amp; Margin Formula</h3>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <DownloadMenuButton
                  onDownload={(fmt) =>
                    exportFmt(
                      fmt,
                      "poumon-net-profit",
                      [
                        { metric: "Gross Income", amount: periodMetrics.income },
                        { metric: "GST Liability", amount: periodMetrics.gst },
                        { metric: "Stock Cost (COGS)", amount: periodMetrics.cost },
                        { metric: "Net Profit", amount: periodMetrics.profit },
                        { metric: "Margin %", amount: `${periodMetrics.margin}%` }
                      ],
                      "Net Profit Report"
                    )
                  }
                />
                <button type="button" className="reset-link" style={{ color: "#2563eb" }} onClick={() => setActiveKpi(null)}>Close ×</button>
              </div>
            </div>
            <div className="gst-row">
              <span>Gross Income ({period.toUpperCase()})</span>
              <strong>₹{periodMetrics.income.toLocaleString("en-IN")}</strong>
            </div>
            <div className="gst-row">
              <span>Less: GST Liability</span>
              <strong style={{ color: "#d97706" }}>-₹{periodMetrics.gst.toFixed(2)}</strong>
            </div>
            <div className="gst-row">
              <span>Less: Stock Cost (COGS)</span>
              <strong style={{ color: "#dc2626" }}>-₹{periodMetrics.cost.toLocaleString("en-IN")}</strong>
            </div>
            <div className="gst-row gst-total-row">
              <span>Net Profit ({periodMetrics.margin}%)</span>
              <strong style={{ color: "#2563eb" }}>₹{periodMetrics.profit.toLocaleString("en-IN")}</strong>
            </div>
            {salesBreakdown.topItems.slice(0, 3).map((it) => (
              <div key={it.name} className="gst-row">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <img src={it.image} alt="" style={{ width: 22, height: 22, borderRadius: 5, objectFit: "cover" }} />
                  {it.name} ({it.qty} sold)
                </span>
                <strong style={{ color: "#0c831f" }}>+₹{Math.round(it.prof)}</strong>
              </div>
            ))}
          </motion.div>
        )}

        {activeKpi === "gst" && (
          <motion.div
            key="kpi-drawer-gst"
            className="report-card kpi-drawer drawer-amber"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            <div className="section-head" style={{ marginBottom: 8 }}>
              <h3 style={{ marginBottom: 0 }}>GST Slab Tax Ledger</h3>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <DownloadMenuButton
                  onDownload={(fmt) =>
                    exportFmt(
                      fmt,
                      "poumon-gst-ledger",
                      bills.map((b) => {
                        const discFactor = 1 - (b.discountPercent || 0) / 100;
                        return {
                          billNo: b.billNo,
                          date: b.date,
                          customer: b.customer,
                          paymentMode: b.paymentMode,
                          taxable: Number((b.subtotal * discFactor).toFixed(2)),
                          cgst: Number((b.gstTotal / 2).toFixed(2)),
                          sgst: Number((b.gstTotal / 2).toFixed(2)),
                          totalGst: b.gstTotal,
                          invoiceTotal: b.grandTotal
                        };
                      }),
                      "GST Ledger"
                    )
                  }
                />
                <button type="button" className="reset-link" style={{ color: "#b45309" }} onClick={() => setActiveKpi(null)}>Close ×</button>
              </div>
            </div>

            <div className="drawer-mini-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
              <div><span>CGST</span><strong>₹{(analytics.totalGst / 2).toFixed(2)}</strong></div>
              <div><span>SGST</span><strong>₹{(analytics.totalGst / 2).toFixed(2)}</strong></div>
              <div><span>Total GST</span><strong style={{ color: "#b45309" }}>₹{analytics.totalGst.toFixed(2)}</strong></div>
            </div>

            {Array.from(new Set([0, 5, 12, 18, ...Object.keys(analytics.gstSlabs).map(Number)]))
              .sort((a, b) => a - b)
              .map((slab) => {
                const tax = analytics.gstSlabs[slab] || 0;
                return (
                  <div key={slab} className="gst-row">
                    <span>{slab === 0 ? "0% (Exempt)" : `${slab}% (${slab / 2}% CGST + ${slab / 2}% SGST)`}</span>
                    <strong>₹{tax.toFixed(2)}</strong>
                  </div>
                );
              })}

            <div className="gst-bill-section">
              <div className="gst-bill-head">
                <strong>All GST Report Bills ({bills.length})</strong>
                <span>CGST + SGST</span>
              </div>
              {bills.map((b) => {
                const discFactor = 1 - (b.discountPercent || 0) / 100;
                const taxable = Math.max(0, b.subtotal * discFactor);
                const cgst = b.gstTotal / 2;
                const sgst = b.gstTotal / 2;
                return (
                  <div key={b.billNo} className="gst-bill-row">
                    <div style={{ minWidth: 0 }}>
                      <strong>{b.billNo} • {b.customer}</strong>
                      <span>
                        {b.date} • Taxable ₹{taxable.toFixed(2)} • {b.paymentMode}
                        {b.discountPercent > 0 ? ` (${b.discountPercent}% Disc)` : ""}
                      </span>
                      <small>
                        CGST ₹{cgst.toFixed(2)} + SGST ₹{sgst.toFixed(2)} • Inv ₹{b.grandTotal.toFixed(2)}
                      </small>
                    </div>
                    <strong className="gst-bill-tax">₹{b.gstTotal.toFixed(2)}</strong>
                  </div>
                );
              })}
            </div>

            <div className="gst-row gst-total-row">
              <span>Total GST Liability</span>
              <strong>₹{analytics.totalGst.toFixed(2)}</strong>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
            </>
          ),
          top_products: (
            <div className="report-card">
              <div className="section-head" style={{ marginBottom: 8 }}>
                <h3 style={{ marginBottom: 0 }}>{secLabel("top_products", "Top Selling Products")}</h3>
          <DownloadMenuButton
            onDownload={(fmt) =>
              exportFmt(
                fmt,
                "poumon-top-selling",
                salesBreakdown.topItems.map((it) => ({ sku: it.sku, name: it.name, qtySold: it.qty, revenue: it.rev, profit: it.prof })),
                "Top Selling Products"
              )
            }
          />
        </div>
        <div className="top-prod-list">
          {salesBreakdown.topItems.map((it, idx) => (
            <div key={it.name} className="top-prod-row">
              <span className="rank-badge">#{idx + 1}</span>
              <img src={it.image} alt={it.name} className="top-prod-img" />
              <div className="top-prod-info">
                <strong>{it.name}</strong>
                <span>{it.sku} • {it.qty} sold • <b style={{ color: "#0c831f" }}>+₹{Math.round(it.prof)} profit</b></span>
              </div>
              <strong className="top-prod-rev">₹{Math.round(it.rev)}</strong>
            </div>
          ))}
        </div>
      </div>
          ),
          payment: (
            <div className="report-card pay-split-card">
              <div className="section-head" style={{ marginBottom: 10 }}>
                <h3 style={{ marginBottom: 0 }}>{secLabel("payment", "Payment Mode Split")}</h3>
          <span className="muted-tag">UPI vs Cash</span>
        </div>

        <div className="pay-split-body">
          {(() => {
            const R = 34;
            const circ = 2 * Math.PI * R;
            const uLen = (upiPct / 100) * circ;
            const cLen = (cashPct / 100) * circ;
            const totalPay = Math.round(upiVal + cashVal);
            return (
              <div className="pay-donut-wrap">
                <svg width="96" height="96" viewBox="0 0 92 92" className="pay-donut-svg">
                  <circle cx="46" cy="46" r={R} fill="none" stroke="#e2e8f0" strokeWidth="10" />
                  <motion.circle
                    cx="46"
                    cy="46"
                    r={R}
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="10"
                    strokeLinecap="round"
                    transform="rotate(-90 46 46)"
                    initial={{ strokeDasharray: `0 ${circ}` }}
                    animate={{ strokeDasharray: `${Math.max(0, uLen - 3)} ${circ}` }}
                    transition={{ duration: 0.65, ease: "easeOut" }}
                  />
                  <motion.circle
                    cx="46"
                    cy="46"
                    r={R}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="10"
                    strokeLinecap="round"
                    transform="rotate(-90 46 46)"
                    strokeDashoffset={-uLen}
                    initial={{ strokeDasharray: `0 ${circ}` }}
                    animate={{ strokeDasharray: `${Math.max(0, cLen - 3)} ${circ}` }}
                    transition={{ duration: 0.65, delay: 0.1, ease: "easeOut" }}
                  />
                </svg>
                <div className="pay-donut-center">
                  <span>Total</span>
                  <strong>₹{totalPay.toLocaleString("en-IN")}</strong>
                </div>
              </div>
            );
          })()}

          <div className="pay-cards-col">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              className={`pay-stat-tile tile-upi pay-tile-btn ${activePayMode === "UPI" ? "tile-upi-open" : ""}`}
              onClick={() => togglePayMode("UPI")}
            >
              <span className="pay-ico-box box-upi">
                <img src="/icons/pay-upi.svg" alt="UPI" />
              </span>
              <div className="pay-stat-info">
                <span className="pay-stat-name">UPI Payments</span>
                <strong>₹{Math.round(upiVal).toLocaleString("en-IN")}</strong>
              </div>
              <span className="pay-pct-pill pct-upi">{activePayMode === "UPI" ? "Hide ▲" : `${upiPct}% ▼`}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              className={`pay-stat-tile tile-cash pay-tile-btn ${activePayMode === "Cash" ? "tile-cash-open" : ""}`}
              onClick={() => togglePayMode("Cash")}
            >
              <span className="pay-ico-box box-cash">
                <img src="/icons/pay-cash.svg" alt="Cash" />
              </span>
              <div className="pay-stat-info">
                <span className="pay-stat-name">Cash Collected</span>
                <strong>₹{Math.round(cashVal).toLocaleString("en-IN")}</strong>
              </div>
              <span className="pay-pct-pill pct-cash">{activePayMode === "Cash" ? "Hide ▲" : `${cashPct}% ▼`}</span>
            </motion.button>
          </div>
        </div>

        {/* Dual-Tone Split Ratio Bar */}
        <div className="pay-ratio-track">
          <motion.div
            className="pay-ratio-upi"
            initial={{ width: 0 }}
            animate={{ width: `${upiPct}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
          <motion.div
            className="pay-ratio-cash"
            initial={{ width: 0 }}
            animate={{ width: `${cashPct}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>

        {/* Inner Transaction Report Drawer for UPI / Cash */}
        <AnimatePresence mode="wait">
          {activePayMode && (() => {
            const txns = bills.filter((b) => b.paymentMode === activePayMode);
            const totalTx = txns.reduce((s, b) => s + b.grandTotal, 0);
            const isUpi = activePayMode === "UPI";
            return (
              <motion.div
                key={`pay-tx-${activePayMode}`}
                className={`pay-tx-drawer ${isUpi ? "tx-upi" : "tx-cash"}`}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <div className="section-head" style={{ marginBottom: 6 }}>
                  <strong style={{ fontSize: 12, color: isUpi ? "#15803d" : "#1d4ed8" }}>
                    {activePayMode} Transactions ({txns.length})
                  </strong>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <DownloadMenuButton
                      onDownload={(fmt) =>
                        exportFmt(fmt, `poumon-${activePayMode.toLowerCase()}-txns`, txns, `${activePayMode} Transactions`)
                      }
                    />
                    <button
                      type="button"
                      className="reset-link"
                      style={{ color: isUpi ? "#15803d" : "#1d4ed8" }}
                      onClick={() => setActivePayMode(null)}
                    >
                      Close ×
                    </button>
                  </div>
                </div>

                {txns.length === 0 ? (
                  <p style={{ fontSize: 11, color: "#64748b", padding: "6px 0" }}>
                    No {activePayMode} transactions recorded yet.
                  </p>
                ) : (
                  <div className="pay-tx-list">
                    {txns.map((b) => (
                      <div key={b.billNo} className="pay-tx-row">
                        <div style={{ minWidth: 0 }}>
                          <strong>{b.billNo} • {b.customer}</strong>
                          <span>
                            {b.date} • {b.items.map((it) => `${it.name} ×${it.qty}`).join(", ")}
                          </span>
                          <small>
                            GST ₹{b.gstTotal.toFixed(2)}
                            {b.discountPercent > 0 ? ` • ${b.discountPercent}% Disc` : ""}
                          </small>
                        </div>
                        <strong className={isUpi ? "tx-amt-upi" : "tx-amt-cash"}>
                          ₹{b.grandTotal.toFixed(2)}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pay-tx-foot">
                  <span>Total {activePayMode} Collected</span>
                  <strong>₹{totalTx.toFixed(2)}</strong>
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>
      </div>
          ),
          departments: (
            <div className="report-card">
              <div className="section-head" style={{ marginBottom: 8 }}>
                <h3 style={{ marginBottom: 0 }}>{secLabel("departments", "Department Sales Breakdown")}</h3>
          <DownloadMenuButton
            onDownload={(fmt) =>
              exportFmt(
                fmt,
                "poumon-department-sales",
                salesBreakdown.depts.map((d) => ({ department: d.label, revenue: d.val })),
                "Department Sales"
              )
            }
          />
        </div>
        {salesBreakdown.depts.map((d) => {
          const pct = Math.round((d.val / salesBreakdown.maxDept) * 100);
          return (
            <div key={d.id} className="dept-bar-row">
              <img src={d.img} alt={d.label} className="dept-bar-img" />
              <div style={{ flex: 1 }}>
                <div className="bar-label">
                  <span>{d.label}</span>
                  <strong>₹{Math.round(d.val)}</strong>
                </div>
                <div className="bar-track">
                  <motion.div
                    className="bar-fill"
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.45 }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
          ),
          valuation: (
            <div className="report-card">
              <div className="section-head" style={{ marginBottom: 8 }}>
                <h3 style={{ marginBottom: 0, display: "flex", alignItems: "center", gap: 6 }}>
                  <Package size={15} color="#0c831f" /> {secLabel("valuation", "Store Stock Valuation")}
                </h3>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <DownloadMenuButton
              onDownload={(fmt) =>
                exportFmt(
                  fmt,
                  "poumon-stock-valuation",
                  products.map((p) => ({ sku: p.sku, name: p.name, stock: p.stock ?? 20, cost: p.cost, sellPrice: p.price, expiry: p.expiry, gst: p.gst })),
                  "Stock Valuation"
                )
              }
            />
            <span className="muted-tag">{products.length} SKUs</span>
          </div>
        </div>
        <div className="val-grid-3">
          <div>
            <span>Retail Value</span>
            <strong>₹{stockStats.retailVal.toLocaleString()}</strong>
          </div>
          <div>
            <span>Cost Value</span>
            <strong>₹{stockStats.costVal.toLocaleString()}</strong>
          </div>
          <div>
            <span>Est. Margin</span>
            <strong style={{ color: "#0c831f" }}>₹{stockStats.potentialProfit.toLocaleString()}</strong>
          </div>
        </div>
        <div className="risk-banner" style={{ marginBottom: 8 }}>
          <AlertTriangle size={14} />
          <span>
            <strong>{stockStats.totalRiskCount} Attention Items</strong> • ₹{stockStats.expiringVal.toLocaleString()} expiring stock value
          </span>
        </div>
        <div className="risk-thumbs">
          {stockStats.riskItems.map((r) => (
            <div key={r.id} className="risk-chip">
              <img src={r.image} alt={r.name} />
              <div>
                <strong>{r.name}</strong>
                <span>{r.isLow ? `${r.stock} pcs left` : `Exp ${r.expiry}`}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
          ),
          market: (
            <div className="report-card">
              <div className="section-head" style={{ marginBottom: 8 }}>
                <h3 style={{ marginBottom: 0 }}>{secLabel("market", "Market Rate vs Store Price")}</h3>
          <DownloadMenuButton
            onDownload={(fmt) => {
              const marketRates = [29, 48, 72, 62, 115, 140];
              exportFmt(
                fmt,
                "poumon-market-rates",
                products.slice(0, 6).map((p, idx) => ({
                  sku: p.sku,
                  name: p.name,
                  storePrice: p.price,
                  marketAvg: marketRates[idx] || Math.round(p.price * 1.08),
                  cost: p.cost
                })),
                "Market Rates"
              );
            }}
          />
        </div>
        <div className="market-list">
          {products.slice(0, 6).map((p, idx) => {
            const marketRates = [29, 48, 72, 62, 115, 140];
            const mktPrice = marketRates[idx] || Math.round(p.price * 1.08);
            const diff = mktPrice - p.price;
            const diffPct = Math.round((Math.abs(diff) / mktPrice) * 100);
            const isCheaper = diff >= 0;

            return (
              <div key={p.id} className="market-row">
                <img src={p.image} alt={p.name} className="top-prod-img" />
                <div className="top-prod-info">
                  <strong>{p.name}</strong>
                  <span>Market Avg: <b>₹{mktPrice}</b> • Cost: ₹{p.cost}</span>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <strong className="top-prod-rev">₹{p.price}</strong>
                  <span className={`mkt-badge ${isCheaper ? "mkt-good" : "mkt-high"}`}>
                    {isCheaper ? `▼ ${diffPct}% Below Mkt` : `▲ ${diffPct}% Above`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
          )
        };
        return activeSections.map((sec) => (
          <React.Fragment key={sec.id}>{sectionNodes[sec.id] || null}</React.Fragment>
        ));
      })()}

    </motion.div>
  );
}
