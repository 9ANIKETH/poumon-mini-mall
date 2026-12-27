import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, CandlestickChart, Pause, Play, Search, X, Package } from "lucide-react";

const POINT_COUNT = 28;
const TICK_MS = 1150;

const W = 380;
const H = 186;
const PLOT_LEFT = 8;
const PLOT_RIGHT = 320;
const PLOT_W = PLOT_RIGHT - PLOT_LEFT;
const PAD_TOP = 16;
const MIRROR_Y = 128;
const VOL_MAX_H = 26;
const REFLECT_SCALE = 0.36;

const TICKER_ITEMS = [
  { sym: "AMUL", price: "₹27", chg: "+1.8%", up: true },
  { sym: "KWALITY", price: "₹85", chg: "+2.4%", up: true },
  { sym: "LAYS", price: "₹20", chg: "-0.5%", up: false },
  { sym: "ATTA", price: "₹245", chg: "+1.1%", up: true },
  { sym: "NESCAFE", price: "₹240", chg: "+1.6%", up: true },
  { sym: "CADBURY", price: "₹80", chg: "+2.1%", up: true },
  { sym: "OIL", price: "₹138", chg: "-0.8%", up: false },
  { sym: "APPLES", price: "₹129", chg: "+0.9%", up: true }
];

const STATIC_PERIODS = {
  week: [
    { label: "Mon", income: 4200, cost: 2950 },
    { label: "Tue", income: 5100, cost: 3400 },
    { label: "Wed", income: 4800, cost: 3250 },
    { label: "Thu", income: 6400, cost: 4300 },
    { label: "Fri", income: 7900, cost: 5200 },
    { label: "Sat", income: 9200, cost: 6100 },
    { label: "Sun", income: 8500, cost: 5600 }
  ],
  month: [
    { label: "W1", income: 28400, cost: 19200 },
    { label: "W2", income: 34200, cost: 22800 },
    { label: "W3", income: 31900, cost: 21400 },
    { label: "W4", income: 42800, cost: 28100 }
  ]
};

function fmtClock(ts) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function fmtCompactInr(val) {
  const n = Math.round(val);
  if (n >= 10000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${n.toLocaleString("en-IN")}`;
}

function buildSmoothPath(pts) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) * 0.5).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function createSeedHistory(baseIncome, baseCost) {
  const now = Date.now();
  const safeInc = Math.max(5, Number(baseIncome) || 1895);
  const safeCost = Math.max(1, Number(baseCost) || Math.round(safeInc * 0.65));
  const costRatio = Math.min(0.92, Math.max(0.25, safeCost / safeInc));
  const floorVal = Math.max(1, safeInc * 0.45);
  const arr = [];
  let prevClose = safeInc * 0.94;

  for (let i = 0; i < POINT_COUNT; i++) {
    const progress = i / (POINT_COUNT - 1);
    const anchor = safeInc * (0.89 + progress * 0.11);
    const wave = Math.sin(i * 0.62) * safeInc * 0.025 + Math.cos(i * 1.15) * safeInc * 0.014;
    const jitter = (Math.random() - 0.48) * safeInc * 0.028;
    const close = i === POINT_COUNT - 1 ? safeInc : Math.max(floorVal, anchor + wave + jitter);
    const open = prevClose;
    const wickPad = safeInc * (0.008 + Math.random() * 0.016);
    const high = Math.max(open, close) + wickPad;
    const low = Math.max(floorVal, Math.min(open, close) - wickPad * 0.85);
    const cost = Math.max(1, close * costRatio + (Math.random() - 0.5) * safeInc * 0.018);
    const vol = 0.28 + Math.min(0.72, Math.abs(close - open) / Math.max(0.5, safeInc * 0.05) + Math.random() * 0.4);
    const ts = now - (POINT_COUNT - 1 - i) * TICK_MS;
    arr.push({
      open,
      high,
      low,
      close,
      cost,
      vol,
      up: close >= open,
      ts,
      label: fmtClock(ts)
    });
    prevClose = close;
  }
  return arr;
}

function makeNextTick(prevPoint, targetIncome, targetCost) {
  const safeTarget = Math.max(5, Number(targetIncome) || 1895);
  const safeCost = Math.max(1, Number(targetCost) || Math.round(safeTarget * 0.65));
  const costRatio = Math.min(0.92, Math.max(0.25, safeCost / safeTarget));
  const floorVal = Math.max(1, safeTarget * 0.45);
  const open = prevPoint.close;
  // Mean-revert softly toward real store/brand/item price while producing authentic stock-market ticks
  const pull = (safeTarget - open) * 0.25;
  const shock = (Math.random() - 0.48) * safeTarget * 0.048;
  const close = Math.max(safeTarget * 0.76, Math.min(safeTarget * 1.2, open + pull + shock));
  const wickUp = safeTarget * (0.006 + Math.random() * 0.02);
  const wickDn = safeTarget * (0.006 + Math.random() * 0.02);
  const high = Math.max(open, close) + wickUp;
  const low = Math.max(floorVal, Math.min(open, close) - wickDn);
  const cost = Math.max(1, prevPoint.cost * 0.65 + (close * costRatio + (Math.random() - 0.5) * safeTarget * 0.015) * 0.35);
  const vol = Math.min(1, 0.22 + Math.abs(close - open) / Math.max(0.5, safeTarget * 0.045) + Math.random() * 0.32);
  const ts = Date.now();
  return {
    open,
    high,
    low,
    close,
    cost,
    vol,
    up: close >= open,
    ts,
    label: fmtClock(ts)
  };
}

function convertStaticSeries(items, targetSell = null, targetCost = null) {
  const refLast = items[items.length - 1]?.income || 1;
  const scale = targetSell !== null && refLast > 0 ? Math.max(5, targetSell) / refLast : 1;
  const costRatio =
    targetSell && targetCost !== null ? Math.min(0.92, Math.max(0.2, targetCost / targetSell)) : null;

  const scaled = items.map((it) => {
    const inc = it.income * scale;
    const cst = costRatio !== null ? inc * costRatio * (0.96 + (it.cost / Math.max(1, it.income)) * 0.06) : it.cost;
    return { label: it.label, income: inc, cost: cst };
  });

  let prev = scaled[0]?.income * 0.92 || 10;
  const maxInc = Math.max(1, ...scaled.map((it) => it.income));
  return scaled.map((it) => {
    const open = prev;
    const close = it.income;
    const pad = maxInc * 0.04;
    const high = Math.max(open, close) + pad;
    const low = Math.max(1, Math.min(open, close) - pad * 0.8);
    prev = close;
    return {
      open,
      high,
      low,
      close,
      cost: it.cost,
      vol: Math.max(0.25, it.income / maxInc),
      up: close >= open,
      ts: Date.now(),
      label: it.label
    };
  });
}

export default function StockTrendChart({
  period,
  analytics,
  marginPct,
  brands = [],
  products = [],
  selectedBrand = null,
  onSelectBrand,
  onAddBrand
}) {
  const [chartType, setChartType] = useState("line");
  const [isLive, setIsLive] = useState(true);
  const [clock, setClock] = useState(() => fmtClock(Date.now()));
  const [hoverIdx, setHoverIdx] = useState(null);
  const [flashDir, setFlashDir] = useState("up");
  const [showCustomBrand, setShowCustomBrand] = useState(false);
  const [customBrand, setCustomBrand] = useState({ name: "", sell: "", cost: "" });
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const activeSell = selectedBrand ? selectedBrand.sellPrice : analytics.totalIncome;
  const activeCost = selectedBrand ? selectedBrand.costPrice : analytics.totalCost;
  const activeMargin =
    activeSell > 0
      ? (((activeSell - activeCost) / activeSell) * 100).toFixed(1)
      : marginPct;

  const initialHistory = useMemo(
    () => createSeedHistory(activeSell, activeCost),
    // Seed once on mount; brand switches re-seed in effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const historyRef = useRef(initialHistory);
  const targetRef = useRef({ income: activeSell, cost: activeCost });
  const chartTypeRef = useRef(chartType);
  const periodRef = useRef(period);
  const isLiveRef = useRef(isLive);
  const hoverIdxRef = useRef(hoverIdx);
  const lastTickRef = useRef(performance.now());
  const smoothRangeRef = useRef({ min: 0, max: Math.max(500, analytics.totalIncome * 1.1) });

  // SVG Element Refs for 60fps direct attribute updates (no React re-render per frame)
  const svgRef = useRef(null);
  const incAreaRef = useRef(null);
  const incLineRef = useRef(null);
  const costLineRef = useRef(null);
  const mirrorAreaRef = useRef(null);
  const mirrorLineRef = useRef(null);
  const volGroupRef = useRef(null);
  const candleGroupRef = useRef(null);
  const liveLineRef = useRef(null);
  const livePillGroupRef = useRef(null);
  const livePillRectRef = useRef(null);
  const livePillTextRef = useRef(null);
  const costPillGroupRef = useRef(null);
  const costPillTextRef = useRef(null);
  const tipGroupRef = useRef(null);
  const tipDotRef = useRef(null);
  const tipRingRef = useRef(null);
  const gridTextRefs = useRef([]);
  const xLabelRefs = useRef([]);
  const crossVRef = useRef(null);
  const crossHRef = useRef(null);
  const crossDotRef = useRef(null);

  const [readout, setReadout] = useState(() => {
    const h = initialHistory;
    const last = h[h.length - 1];
    const first = h[0];
    return {
      price: Math.round(last.close),
      cost: Math.round(last.cost),
      open: Math.round(first.open),
      high: Math.round(Math.max(...h.map((p) => p.high))),
      low: Math.round(Math.min(...h.map((p) => p.low))),
      delta: Math.round(last.close - first.open),
      deltaPct: first.open > 0 ? (((last.close - first.open) / first.open) * 100).toFixed(2) : "0.00",
      label: last.label,
      up: last.close >= first.open
    };
  });

  useEffect(() => {
    targetRef.current = { income: activeSell, cost: activeCost };
  }, [activeSell, activeCost]);

  const selectedBrandRef = useRef(selectedBrand);
  useEffect(() => {
    selectedBrandRef.current = selectedBrand;
  }, [selectedBrand]);

  // Unified Live Search across all Brands/Companies AND Store Products/SKUs
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const brandMatches = brands
      .filter((b) => !q || b.name.toLowerCase().includes(q) || (b.cat || "").toLowerCase().includes(q))
      .map((b) => ({
        kind: "brand",
        key: `brand-${b.name}`,
        name: b.name,
        sub: b.cat || "Brand / Company",
        img: b.img || "/images/chips.jpg",
        sellPrice: b.sellPrice,
        costPrice: b.costPrice,
        payload: b
      }));

    const productMatches = products
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.group.toLowerCase().includes(q)
      )
      .map((p) => ({
        kind: "product",
        key: `prod-${p.id}`,
        name: p.name,
        sub: `${p.sku} • Stock: ${p.stock ?? 20} pcs • ${p.gst > 0 ? `${p.gst}% GST` : "No GST"}`,
        img: p.image || "/images/chips.jpg",
        sellPrice: p.price,
        costPrice: p.cost,
        stock: p.stock ?? 20,
        expiry: p.expiry,
        gst: p.gst,
        payload: {
          name: p.name,
          cat: `${p.sku} • ${p.unit}`,
          img: p.image,
          sellPrice: p.price,
          costPrice: p.cost,
          stock: p.stock ?? 20,
          expiry: p.expiry,
          gst: p.gst,
          isProduct: true,
          sales: `₹${p.price}`,
          growth: p.price > 0 ? `+${Math.round(((p.price - p.cost) / p.price) * 100)}%` : "0%"
        }
      }));

    const combined = q ? [...brandMatches, ...productMatches] : [...brandMatches.slice(0, 4), ...productMatches.slice(0, 4)];
    return combined.slice(0, 8);
  }, [searchQuery, brands, products]);

  // Re-seed live chart cleanly whenever user switches company / brand / product
  const selectedBrandKey = selectedBrand ? selectedBrand.name : "all";
  useEffect(() => {
    const fresh = createSeedHistory(activeSell, activeCost);
    historyRef.current = fresh;
    smoothRangeRef.current = { min: 0, max: Math.max(10, activeSell * 1.15), ready: false };
    setHoverIdx(null);
    const last = fresh[fresh.length - 1];
    const first = fresh[0];
    setReadout({
      price: Math.round(last.close),
      cost: Math.round(last.cost),
      open: Math.round(first.open),
      high: Math.round(Math.max(...fresh.map((p) => p.high))),
      low: Math.round(Math.min(...fresh.map((p) => p.low))),
      delta: Math.round(last.close - first.open),
      deltaPct: first.open > 0 ? (((last.close - first.open) / first.open) * 100).toFixed(2) : "0.00",
      label: last.label,
      up: last.close >= first.open
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBrandKey]);

  useEffect(() => {
    chartTypeRef.current = chartType;
  }, [chartType]);

  useEffect(() => {
    periodRef.current = period;
    setHoverIdx(null);
  }, [period]);

  useEffect(() => {
    isLiveRef.current = isLive;
  }, [isLive]);

  useEffect(() => {
    hoverIdxRef.current = hoverIdx;
  }, [hoverIdx]);

  // 1-second digital terminal clock
  useEffect(() => {
    const id = setInterval(() => {
      setClock(fmtClock(Date.now()));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Main 60fps requestAnimationFrame streaming & rendering loop
  useEffect(() => {
    let rafId = null;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const getActiveSeries = () => {
      if (periodRef.current === "today") return historyRef.current;
      const sb = selectedBrandRef.current;
      return convertStaticSeries(
        STATIC_PERIODS[periodRef.current],
        sb ? sb.sellPrice : null,
        sb ? sb.costPrice : null
      );
    };

    const updateReadoutFromSeries = (series, idxOverride = null) => {
      if (!series.length) return;
      const focusIdx =
        idxOverride !== null && idxOverride >= 0 && idxOverride < series.length
          ? idxOverride
          : series.length - 1;
      const focus = series[focusIdx];
      const first = series[0];
      const delta = Math.round(focus.close - first.open);
      const deltaPct = first.open > 0 ? (((focus.close - first.open) / first.open) * 100).toFixed(2) : "0.00";
      setReadout({
        price: Math.round(focus.close),
        cost: Math.round(focus.cost),
        open: Math.round(first.open),
        high: Math.round(Math.max(...series.map((p) => p.high))),
        low: Math.round(Math.min(...series.map((p) => p.low))),
        delta,
        deltaPct,
        label: focus.label,
        up: focus.close >= first.open
      });
    };

    const renderFrame = (nowMs) => {
      const isToday = periodRef.current === "today";
      const streaming = isToday && isLiveRef.current && !reduceMotion;

      let scrollOffsetRatio = 0;
      if (streaming) {
        const elapsed = nowMs - lastTickRef.current;
        if (elapsed >= TICK_MS) {
          lastTickRef.current = nowMs;
          const prev = historyRef.current;
          const nextPt = makeNextTick(prev[prev.length - 1], targetRef.current.income, targetRef.current.cost);
          const nextHist = [...prev.slice(1), nextPt];
          historyRef.current = nextHist;
          setFlashDir(nextPt.up ? "up" : "down");
          updateReadoutFromSeries(nextHist, hoverIdxRef.current);
          scrollOffsetRatio = 0;
        } else {
          scrollOffsetRatio = Math.min(1, Math.max(0, elapsed / TICK_MS));
        }
      } else {
        lastTickRef.current = nowMs;
      }

      const series = getActiveSeries();
      const len = series.length;
      if (len < 2) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Compute target Y scale cleanly covering both income & cost with breathing room
      let rawMin = Infinity;
      let rawMax = -Infinity;
      for (let i = 0; i < len; i++) {
        const p = series[i];
        if (p.low < rawMin) rawMin = p.low;
        if (p.cost < rawMin) rawMin = p.cost;
        if (p.high > rawMax) rawMax = p.high;
      }
      const span = Math.max(2, rawMax * 0.14, rawMax - rawMin);
      const targetMin = Math.max(0, rawMin - span * 0.24);
      const targetMax = rawMax + span * 0.14;

      // Smoothly damp Y-axis scaling so ticks never jump vertically
      const sr = smoothRangeRef.current;
      if (!sr.ready || !isToday) {
        sr.min = targetMin;
        sr.max = targetMax;
        sr.ready = true;
      } else {
        sr.min += (targetMin - sr.min) * 0.08;
        sr.max += (targetMax - sr.max) * 0.08;
      }
      const ySpan = Math.max(2, sr.max - sr.min);

      const liveTipRight = PLOT_RIGHT - 10;
      const usableW = liveTipRight - PLOT_LEFT;
      const stepX = usableW / Math.max(1, len - 1);

      // Subtle continuous leftward slide on Today (Live) so the ENTIRE line flows smoothly!
      const slidePx = streaming ? scrollOffsetRatio * stepX : 0;

      const toY = (val) => MIRROR_Y - ((val - sr.min) / ySpan) * (MIRROR_Y - PAD_TOP);
      const toX = (i) => PLOT_LEFT + i * stepX - slidePx;

      const incPts = [];
      const costPts = [];
      for (let i = 0; i < len; i++) {
        incPts.push({ x: toX(i), y: toY(series[i].close) });
        costPts.push({ x: toX(i), y: toY(series[i].cost) });
      }
      // Keep the rightmost live tip anchored cleanly at liveTipRight by projecting smoothly
      if (streaming) {
        const last = incPts[len - 1];
        const prev = incPts[len - 2];
        const costLast = costPts[len - 1];
        const costPrev = costPts[len - 2];
        if (liveTipRight - last.x > 1.5) {
          const microOsc = Math.sin(nowMs * 0.0042) * 1.4;
          const synthY = Math.max(PAD_TOP, Math.min(MIRROR_Y - 8, last.y + (last.y - prev.y) * 0.08 + microOsc));
          incPts.push({ x: liveTipRight, y: synthY });
          costPts.push({
            x: liveTipRight,
            y: Math.max(PAD_TOP + 6, Math.min(MIRROR_Y - 4, costLast.y + (costLast.y - costPrev.y) * 0.06))
          });
        }
      }

      const lastPt = incPts[incPts.length - 1];
      const lastCostPt = costPts[costPts.length - 1];
      const isUpOverall = series[len - 1].close >= series[0].open;
      const strokeMain = isUpOverall ? "#16a34a" : "#dc2626";
      const fillTopStop = isUpOverall ? "#16a34a" : "#dc2626";

      // Update gradient stop hues directly
      const svgEl = svgRef.current;
      if (svgEl) {
        const stops = svgEl.querySelectorAll(".dyn-stop");
        stops.forEach((s) => s.setAttribute("stop-color", fillTopStop));
        const glowEl = svgEl.querySelector("#stockGlowFlood");
        if (glowEl) glowEl.setAttribute("flood-color", strokeMain);
      }

      const modeLine = chartTypeRef.current === "line";

      if (incLineRef.current && incAreaRef.current && costLineRef.current) {
        if (modeLine) {
          const incLine = buildSmoothPath(incPts);
          const incArea = `${incLine} L ${lastPt.x.toFixed(1)} ${MIRROR_Y} L ${incPts[0].x.toFixed(1)} ${MIRROR_Y} Z`;
          const costLine = buildSmoothPath(costPts);

          incLineRef.current.setAttribute("d", incLine);
          incLineRef.current.setAttribute("stroke", strokeMain);
          incLineRef.current.setAttribute("opacity", "1");

          incAreaRef.current.setAttribute("d", incArea);
          incAreaRef.current.setAttribute("opacity", "1");

          costLineRef.current.setAttribute("d", costLine);
          costLineRef.current.setAttribute("opacity", "0.9");
        } else {
          incLineRef.current.setAttribute("opacity", "0");
          incAreaRef.current.setAttribute("opacity", "0");
          costLineRef.current.setAttribute("d", buildSmoothPath(costPts));
          costLineRef.current.setAttribute("opacity", "0.65");
        }
      }

      // Mirror Reflection below MIRROR_Y
      if (mirrorLineRef.current && mirrorAreaRef.current) {
        const mirrorPts = incPts.map((p) => ({
          x: p.x,
          y: Math.min(H - 6, MIRROR_Y + (MIRROR_Y - p.y) * REFLECT_SCALE)
        }));
        const mLine = buildSmoothPath(mirrorPts);
        const mArea = `${mLine} L ${mirrorPts[mirrorPts.length - 1].x.toFixed(1)} ${MIRROR_Y} L ${mirrorPts[0].x.toFixed(1)} ${MIRROR_Y} Z`;
        mirrorLineRef.current.setAttribute("d", mLine);
        mirrorLineRef.current.setAttribute("stroke", strokeMain);
        mirrorLineRef.current.setAttribute("opacity", modeLine ? "0.34" : "0.14");
        mirrorAreaRef.current.setAttribute("d", mArea);
        mirrorAreaRef.current.setAttribute("opacity", modeLine ? "1" : "0.35");
      }

      // Volume Bars along mirror axis
      if (volGroupRef.current) {
        const children = volGroupRef.current.children;
        const barW = Math.max(2.5, Math.min(12, stepX * 0.56));
        for (let i = 0; i < children.length; i++) {
          const rect = children[i];
          if (i < len) {
            const p = series[i];
            const h = Math.max(3, p.vol * VOL_MAX_H);
            const x = toX(i) - barW / 2;
            rect.setAttribute("x", x.toFixed(1));
            rect.setAttribute("y", (MIRROR_Y - h).toFixed(1));
            rect.setAttribute("width", barW.toFixed(1));
            rect.setAttribute("height", h.toFixed(1));
            rect.setAttribute("fill", p.up ? "rgba(22, 163, 74, 0.22)" : "rgba(220, 38, 38, 0.20)");
            rect.setAttribute("opacity", "1");
          } else {
            rect.setAttribute("opacity", "0");
          }
        }
      }

      // Candlesticks (visible when chartType === "candles")
      if (candleGroupRef.current) {
        const nodes = candleGroupRef.current.children;
        const bodyW = Math.max(3.2, Math.min(16, stepX * 0.62));
        for (let i = 0; i < nodes.length; i++) {
          const g = nodes[i];
          if (!modeLine && i < len) {
            const p = series[i];
            const x = toX(i);
            const yHigh = toY(p.high);
            const yLow = toY(p.low);
            const yOpen = toY(p.open);
            const yClose = toY(p.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(2.2, Math.abs(yClose - yOpen));
            const color = p.up ? "#16a34a" : "#dc2626";
            const wick = g.children[0];
            const body = g.children[1];
            wick.setAttribute("x1", x.toFixed(1));
            wick.setAttribute("x2", x.toFixed(1));
            wick.setAttribute("y1", yHigh.toFixed(1));
            wick.setAttribute("y2", yLow.toFixed(1));
            wick.setAttribute("stroke", color);
            body.setAttribute("x", (x - bodyW / 2).toFixed(1));
            body.setAttribute("y", bodyTop.toFixed(1));
            body.setAttribute("width", bodyW.toFixed(1));
            body.setAttribute("height", bodyH.toFixed(1));
            body.setAttribute("fill", color);
            g.setAttribute("opacity", "1");
          } else {
            g.setAttribute("opacity", "0");
          }
        }
      }

      // Horizontal Live Reference Line + Right Y-Axis Price Pills
      if (liveLineRef.current) {
        liveLineRef.current.setAttribute("y1", lastPt.y.toFixed(1));
        liveLineRef.current.setAttribute("y2", lastPt.y.toFixed(1));
        liveLineRef.current.setAttribute("stroke", strokeMain);
      }

      const incPillTop = Math.max(4, Math.min(MIRROR_Y - 18, lastPt.y - 9));
      if (livePillGroupRef.current && livePillRectRef.current && livePillTextRef.current) {
        livePillGroupRef.current.setAttribute("transform", `translate(322, ${incPillTop.toFixed(1)})`);
        livePillRectRef.current.setAttribute("fill", strokeMain);
        livePillTextRef.current.textContent = fmtCompactInr(series[len - 1].close);
      }

      let costPillTop = Math.max(4, Math.min(MIRROR_Y - 15, lastCostPt.y - 7.5));
      if (Math.abs(costPillTop - incPillTop) < 19) {
        costPillTop = incPillTop + 20 <= MIRROR_Y - 15 ? incPillTop + 20 : Math.max(4, incPillTop - 17);
      }
      if (costPillGroupRef.current && costPillTextRef.current) {
        costPillGroupRef.current.setAttribute("transform", `translate(322, ${costPillTop.toFixed(1)})`);
        costPillTextRef.current.textContent = fmtCompactInr(series[len - 1].cost);
      }

      // Glowing Live Beacon Tip
      if (tipGroupRef.current && tipDotRef.current && tipRingRef.current) {
        tipGroupRef.current.setAttribute("transform", `translate(${lastPt.x.toFixed(1)}, ${lastPt.y.toFixed(1)})`);
        tipDotRef.current.setAttribute("fill", strokeMain);
        tipRingRef.current.setAttribute("stroke", strokeMain);
        const phase = (nowMs % 1500) / 1500;
        tipRingRef.current.setAttribute("r", (4 + phase * 9).toFixed(1));
        tipRingRef.current.setAttribute("opacity", ((1 - phase) * 0.72).toFixed(2));
        tipGroupRef.current.setAttribute("opacity", modeLine ? "1" : "0.85");
      }

      // Y-Axis Grid Price Labels (auto-hide when colliding with live/cost pills)
      const gridYs = [28, 60, 92, 118];
      const levels = [0.15, 0.42, 0.69, 0.92];
      const incCenterY = incPillTop + 9;
      const costCenterY = costPillTop + 7.5;
      levels.forEach((ratio, idx) => {
        const el = gridTextRefs.current[idx];
        if (!el) return;
        const val = sr.max - ratio * ySpan;
        el.textContent = fmtCompactInr(Math.max(0, val));
        const collides =
          Math.abs(gridYs[idx] - incCenterY) < 15 ||
          Math.abs(gridYs[idx] - costCenterY) < 14;
        el.setAttribute("opacity", collides ? "0" : "1");
      });

      // X-Axis Time Labels (5 evenly spaced)
      const xSlots = [0, 0.25, 0.5, 0.75, 1];
      xSlots.forEach((frac, idx) => {
        const el = xLabelRefs.current[idx];
        if (!el) return;
        const sIdx = Math.min(len - 1, Math.round(frac * (len - 1)));
        const pt = series[sIdx];
        el.textContent = isToday ? (idx === 4 ? "LIVE" : fmtClock(pt.ts)) : pt.label;
      });

      // Interactive Crosshair Scrubber
      const hIdx = hoverIdxRef.current;
      if (crossVRef.current && crossHRef.current && crossDotRef.current) {
        if (hIdx !== null && hIdx >= 0 && hIdx < len) {
          const cx = toX(hIdx);
          const cy = toY(series[hIdx].close);
          crossVRef.current.setAttribute("x1", cx.toFixed(1));
          crossVRef.current.setAttribute("x2", cx.toFixed(1));
          crossVRef.current.setAttribute("opacity", "0.75");
          crossHRef.current.setAttribute("y1", cy.toFixed(1));
          crossHRef.current.setAttribute("y2", cy.toFixed(1));
          crossHRef.current.setAttribute("opacity", "0.55");
          crossDotRef.current.setAttribute("cx", cx.toFixed(1));
          crossDotRef.current.setAttribute("cy", cy.toFixed(1));
          crossDotRef.current.setAttribute("fill", strokeMain);
          crossDotRef.current.setAttribute("opacity", "1");
        } else {
          crossVRef.current.setAttribute("opacity", "0");
          crossHRef.current.setAttribute("opacity", "0");
          crossDotRef.current.setAttribute("opacity", "0");
        }
      }

      if (!reduceMotion || isToday) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    updateReadoutFromSeries(getActiveSeries(), hoverIdxRef.current);
    rafId = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [period]);

  const handlePointerScrub = (e) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(PLOT_LEFT, Math.min(PLOT_RIGHT - 10, relX));
    const series =
      period === "today"
        ? historyRef.current
        : convertStaticSeries(
            STATIC_PERIODS[period],
            selectedBrand ? selectedBrand.sellPrice : null,
            selectedBrand ? selectedBrand.costPrice : null
          );
    const frac = (clamped - PLOT_LEFT) / (PLOT_RIGHT - 10 - PLOT_LEFT);
    const idx = Math.max(0, Math.min(series.length - 1, Math.round(frac * (series.length - 1))));
    setHoverIdx(idx);

    const focus = series[idx];
    const first = series[0];
    setReadout({
      price: Math.round(focus.close),
      cost: Math.round(focus.cost),
      open: Math.round(first.open),
      high: Math.round(Math.max(...series.map((p) => p.high))),
      low: Math.round(Math.min(...series.map((p) => p.low))),
      delta: Math.round(focus.close - first.open),
      deltaPct: first.open > 0 ? (((focus.close - first.open) / first.open) * 100).toFixed(2) : "0.00",
      label: focus.label,
      up: focus.close >= first.open
    });
  };

  const clearScrub = () => {
    setHoverIdx(null);
    const series =
      period === "today"
        ? historyRef.current
        : convertStaticSeries(
            STATIC_PERIODS[period],
            selectedBrand ? selectedBrand.sellPrice : null,
            selectedBrand ? selectedBrand.costPrice : null
          );
    const last = series[series.length - 1];
    const first = series[0];
    setReadout({
      price: Math.round(last.close),
      cost: Math.round(last.cost),
      open: Math.round(first.open),
      high: Math.round(Math.max(...series.map((p) => p.high))),
      low: Math.round(Math.min(...series.map((p) => p.low))),
      delta: Math.round(last.close - first.open),
      deltaPct: first.open > 0 ? (((last.close - first.open) / first.open) * 100).toFixed(2) : "0.00",
      label: last.label,
      up: last.close >= first.open
    });
  };

  const deltaUp = readout.delta >= 0;

  return (
    <div className="stock-terminal-card">
      {/* Terminal Header */}
      <div className="st-header">
        <div className="st-left">
          <div className="st-live-row">
            <span className={`live-pulse-dot ${deltaUp ? "" : "dot-bear"}`} />
            <span className="st-live-label">
              {hoverIdx !== null
                ? `Point • ${readout.label}`
                : period === "today"
                  ? isLive ? `LIVE • ${clock}` : `PAUSED • ${clock}`
                  : `${period.toUpperCase()} MARKET VIEW`}
            </span>
          </div>

          <div className="st-price-row">
            <strong className={`st-hero-price ${flashDir === "up" ? "flash-up" : "flash-down"}`}>
              ₹{readout.price.toLocaleString("en-IN")}
            </strong>
            <span className={`st-delta-pill ${deltaUp ? "up" : "down"}`}>
              {deltaUp ? "▲" : "▼"} {deltaUp ? "+" : ""}₹{Math.abs(readout.delta)} ({deltaUp ? "+" : ""}{readout.deltaPct}%)
            </span>
          </div>
        </div>

        <div className="st-controls">
          <div className="st-mode-toggle" role="tablist" aria-label="Chart Type">
            <button
              type="button"
              className={chartType === "line" ? "active" : ""}
              onClick={() => setChartType("line")}
              title="Live Area Line"
            >
              <Activity size={13} />
            </button>
            <button
              type="button"
              className={chartType === "candles" ? "active" : ""}
              onClick={() => setChartType("candles")}
              title="Candlesticks"
            >
              <CandlestickChart size={13} />
            </button>
          </div>
          {period === "today" && (
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              className={`st-play-btn ${isLive ? "running" : ""}`}
              onClick={() => setIsLive((v) => !v)}
              title={isLive ? "Pause live feed" : "Resume live feed"}
            >
              {isLive ? <Pause size={12} /> : <Play size={12} />}
              <span>{isLive ? "Live" : "Play"}</span>
            </motion.button>
          )}
        </div>
      </div>

      {/* Live Brand / Company / Stock Search Bar */}
      <div className="st-search-wrap">
        <div className="st-search-box">
          <Search size={14} className="st-search-ico" />
          <input
            type="text"
            value={searchQuery}
            placeholder="Search brand, company, item or SKU..."
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="st-search-clear"
              aria-label="Clear stock search"
              onClick={() => {
                setSearchQuery("");
                setSearchOpen(true);
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <AnimatePresence>
          {searchOpen && (
            <motion.div
              className="st-search-dropdown"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              {searchResults.length > 0 ? (
                searchResults.map((res) => (
                  <button
                    key={res.key}
                    type="button"
                    className={`st-search-item ${selectedBrand?.name === res.name ? "active" : ""}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (onSelectBrand) onSelectBrand(res.payload);
                      setSearchQuery("");
                      setSearchOpen(false);
                    }}
                  >
                    <img src={res.img} alt={res.name} className="st-sr-img" />
                    <div className="st-sr-info">
                      <div className="st-sr-title">
                        <strong>{res.name}</strong>
                        <span className={`st-sr-tag ${res.kind === "product" ? "tag-item" : "tag-brand"}`}>
                          {res.kind === "product" ? "ITEM" : "BRAND"}
                        </span>
                      </div>
                      <span className="st-sr-sub">{res.sub}</span>
                    </div>
                    <div className="st-sr-price">
                      <strong>₹{res.sellPrice.toLocaleString("en-IN")}</strong>
                      <small>Cost ₹{res.costPrice}</small>
                    </div>
                  </button>
                ))
              ) : (
                <div className="st-search-empty">
                  <span>No match for "{searchQuery}"</span>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setCustomBrand({ name: searchQuery.trim(), sell: "", cost: "" });
                      setShowCustomBrand(true);
                      setSearchOpen(false);
                    }}
                  >
                    + Track "{searchQuery.trim()}"
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Active Selected Brand / Product Info Banner */}
      {selectedBrand && (
        <div className="st-selected-banner">
          <div className="st-sel-left">
            {selectedBrand.img && <img src={selectedBrand.img} alt={selectedBrand.name} />}
            <div>
              <strong>{selectedBrand.name}</strong>
              <span>
                {selectedBrand.isProduct ? (
                  <>
                    <Package size={10} style={{ display: "inline", verticalAlign: "-1px", marginRight: 3 }} />
                    Stock: <b>{selectedBrand.stock} pcs</b> • Exp: {selectedBrand.expiry || "N/A"} • {selectedBrand.gst > 0 ? `${selectedBrand.gst}% GST` : "No GST"}
                  </>
                ) : (
                  selectedBrand.cat || "Custom Company / Brand"
                )}
              </span>
            </div>
          </div>
          <button type="button" onClick={() => onSelectBrand && onSelectBrand(null)}>
            All Store ×
          </button>
        </div>
      )}

      {/* Brand / Company Selector Bar */}
      <div className="st-brand-bar">
        <button
          type="button"
          className={`st-brand-pill ${!selectedBrand ? "active" : ""}`}
          onClick={() => onSelectBrand && onSelectBrand(null)}
        >
          All Store
        </button>
        {brands.map((b) => (
          <button
            key={b.name}
            type="button"
            className={`st-brand-pill ${selectedBrand?.name === b.name ? "active" : ""}`}
            onClick={() => onSelectBrand && onSelectBrand(b)}
          >
            {b.name}
          </button>
        ))}
        <button
          type="button"
          className="st-brand-pill st-brand-add"
          onClick={() => setShowCustomBrand((v) => !v)}
        >
          {showCustomBrand ? "× Close" : "+ Brand"}
        </button>
      </div>

      {showCustomBrand && (
        <form
          className="st-add-brand-form"
          onSubmit={(e) => {
            e.preventDefault();
            const sell = Number(customBrand.sell);
            const cost = Number(customBrand.cost) || Math.round(sell * 0.78);
            if (!customBrand.name.trim() || sell <= 0) return;
            const added = {
              name: customBrand.name.trim(),
              cat: "Custom Brand",
              img: "/images/chips.jpg",
              sellPrice: sell,
              costPrice: cost,
              sales: `₹${sell.toLocaleString("en-IN")}`,
              growth: sell >= cost ? `+${Math.round(((sell - cost) / sell) * 100)}%` : "0%"
            };
            if (onAddBrand) onAddBrand(added);
            setCustomBrand({ name: "", sell: "", cost: "" });
            setShowCustomBrand(false);
          }}
        >
          <input
            required
            placeholder="Company / Brand"
            value={customBrand.name}
            onChange={(e) => setCustomBrand({ ...customBrand, name: e.target.value })}
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Sell ₹"
            value={customBrand.sell}
            onChange={(e) => setCustomBrand({ ...customBrand, sell: e.target.value })}
          />
          <input
            type="number"
            min="0"
            placeholder="Cost ₹"
            value={customBrand.cost}
            onChange={(e) => setCustomBrand({ ...customBrand, cost: e.target.value })}
          />
          <button type="submit">Check</button>
        </form>
      )}

      {/* Selling Price / Cost Price / High / Low / Margin Strip */}
      <div className="st-ohlc-bar">
        <div><span>SELL</span><strong className="txt-up">₹{readout.price.toLocaleString("en-IN")}</strong></div>
        <div><span>COST</span><strong>₹{readout.cost.toLocaleString("en-IN")}</strong></div>
        <div><span>HIGH</span><strong className="txt-up">₹{readout.high.toLocaleString("en-IN")}</strong></div>
        <div><span>LOW</span><strong className="txt-dn">₹{readout.low.toLocaleString("en-IN")}</strong></div>
        <div><span>MARGIN</span><strong className="txt-up">{activeMargin}%</strong></div>
      </div>

      {/* Full-Container Live Streaming SVG Chart */}
      <div
        className="st-canvas-wrap"
        onPointerMove={handlePointerScrub}
        onPointerDown={handlePointerScrub}
        onPointerLeave={clearScrub}
      >
        {/* Subtle horizontal live shimmer sweep across the full graph container */}
        {period === "today" && isLive && <div className="st-sweep-beam" aria-hidden="true" />}

        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="st-svg" aria-label="Live Stock Style Income vs Cost Chart">
          <defs>
            <linearGradient id="stockAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop className="dyn-stop" offset="0%" stopColor="#16a34a" stopOpacity="0.32" />
              <stop className="dyn-stop" offset="78%" stopColor="#16a34a" stopOpacity="0.06" />
              <stop className="dyn-stop" offset="100%" stopColor="#16a34a" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="stockMirrorGrad" x1="0" y1="0" x2="0" y2="1">
              <stop className="dyn-stop" offset="0%" stopColor="#16a34a" stopOpacity="0.22" />
              <stop className="dyn-stop" offset="100%" stopColor="#16a34a" stopOpacity="0" />
            </linearGradient>
            <filter id="stockLineGlow" x="-10%" y="-25%" width="120%" height="150%">
              <feDropShadow id="stockGlowFlood" dx="0" dy="2" stdDeviation="2.4" floodColor="#16a34a" floodOpacity="0.42" />
            </filter>
            <clipPath id="stockPlotClip">
              <rect x={PLOT_LEFT - 2} y="0" width={PLOT_W + 4} height={H} />
            </clipPath>
          </defs>

          {/* Horizontal Gridlines & Right Y-Axis Scale */}
          {[28, 60, 92, 118].map((yPos, i) => (
            <g key={yPos}>
              <line x1={PLOT_LEFT} y1={yPos} x2={PLOT_RIGHT} y2={yPos} stroke="#eef2f6" strokeWidth="1" strokeDasharray="3 3" />
              <text
                ref={(el) => { gridTextRefs.current[i] = el; }}
                x="325"
                y={yPos + 3}
                fontSize="8"
                fontWeight="700"
                fill="#94a3b8"
              >
                ₹0
              </text>
            </g>
          ))}

          {/* Vertical Terminal Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const x = PLOT_LEFT + f * PLOT_W;
            return <line key={f} x1={x} y1={PAD_TOP} x2={x} y2={MIRROR_Y} stroke="#f1f5f9" strokeWidth="1" />;
          })}

          {/* Mirror Axis Baseline */}
          <line x1={PLOT_LEFT} y1={MIRROR_Y} x2={PLOT_RIGHT} y2={MIRROR_Y} stroke="#86efac" strokeWidth="1.2" opacity="0.85" />

          {/* Clipped Scrolling Layer (Volume + Candles + Mirror + Curves) */}
          <g clipPath="url(#stockPlotClip)">
            {/* Volume Histogram Bars */}
            <g ref={volGroupRef}>
              {Array.from({ length: POINT_COUNT }).map((_, i) => (
                <rect key={`v-${i}`} rx="1" />
              ))}
            </g>

            {/* 60fps Mirror Reflection Below Axis */}
            <path ref={mirrorAreaRef} fill="url(#stockMirrorGrad)" />
            <path ref={mirrorLineRef} fill="none" stroke="#16a34a" strokeWidth="1.4" strokeLinecap="round" />

            {/* Main Live Streaming Income Area + Glowing Line + Cost Line */}
            <path ref={incAreaRef} fill="url(#stockAreaGrad)" />
            <path
              ref={incLineRef}
              fill="none"
              stroke="#16a34a"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#stockLineGlow)"
            />
            <path
              ref={costLineRef}
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />

            {/* OHLC Candlesticks Layer */}
            <g ref={candleGroupRef}>
              {Array.from({ length: POINT_COUNT }).map((_, i) => (
                <g key={`c-${i}`} opacity="0">
                  <line strokeWidth="1.2" strokeLinecap="round" />
                  <rect rx="1" />
                </g>
              ))}
            </g>

            {/* Glowing Live Tip Beacon */}
            <g ref={tipGroupRef}>
              <circle ref={tipRingRef} r="6" fill="none" stroke="#16a34a" strokeWidth="1.5" opacity="0.6" />
              <circle ref={tipDotRef} r="3.4" fill="#16a34a" stroke="#ffffff" strokeWidth="1.5" />
            </g>

            {/* Interactive Scrub Crosshair */}
            <line ref={crossVRef} y1={PAD_TOP} y2={H - 8} stroke="#0f172a" strokeWidth="1" strokeDasharray="3 2" opacity="0" />
            <line ref={crossHRef} x1={PLOT_LEFT} x2={PLOT_RIGHT} stroke="#0f172a" strokeWidth="1" strokeDasharray="3 2" opacity="0" />
            <circle ref={crossDotRef} r="4.2" fill="#16a34a" stroke="#ffffff" strokeWidth="1.8" opacity="0" />
          </g>

          {/* Horizontal Live Price Reference Line */}
          <line ref={liveLineRef} x1={PLOT_LEFT} x2={PLOT_RIGHT} stroke="#16a34a" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />

          {/* Right Y-Axis Divider */}
          <line x1={PLOT_RIGHT} y1="8" x2={PLOT_RIGHT} y2={H - 12} stroke="#e2e8f0" strokeWidth="1" />

          {/* Gliding Live Cost Tag */}
          <g ref={costPillGroupRef} transform="translate(322, 82)">
            <rect width="54" height="15" rx="4" fill="#334155" />
            <text ref={costPillTextRef} x="27" y="10.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#f8fafc">
              ₹0
            </text>
          </g>

          {/* Gliding Live Income Price Tag */}
          <g ref={livePillGroupRef} transform="translate(322, 48)">
            <rect ref={livePillRectRef} width="54" height="18" rx="4" fill="#16a34a" />
            <text ref={livePillTextRef} x="27" y="12" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#ffffff">
              ₹0
            </text>
          </g>
        </svg>

        {/* Bottom X-Axis Labels */}
        <div className="st-x-labels">
          {[0, 1, 2, 3, 4].map((idx) => (
            <span
              key={idx}
              ref={(el) => { xLabelRefs.current[idx] = el; }}
              className={idx === 4 && period === "today" ? "st-x-live" : ""}
            >
              --
            </span>
          ))}
        </div>
      </div>

      {/* Live Stock-Market Marquee Ticker Tape */}
      <div className="st-ticker-wrap" aria-label="Live store ticker">
        <div className="st-ticker-track">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span key={`${item.sym}-${idx}`} className="st-ticker-item">
              <b>{item.sym}</b>
              <span className="st-tk-p">{item.price}</span>
              <span className={item.up ? "txt-up" : "txt-dn"}>{item.chg}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
