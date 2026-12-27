import React, { useState, useMemo, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  FileText,
  Share2,
  Printer,
  MessageCircle,
  Download,
  PlusCircle,
  ShieldCheck
} from "lucide-react";
import {
  getConnectedPosDevice,
  subscribePosStatus,
  printViaConnectedPos
} from "../utils/escPosPrinter";

const FORMATS = [
  { id: "80mm", label: "80mm Thermal" },
  { id: "58mm", label: "58mm Thermal" },
  { id: "a4", label: "A4 Invoice" }
];

// Deterministic HSN code lookup based on GST rate / item name
function inferHsn(name = "", gst = 0) {
  const ln = name.toLowerCase();
  if (ln.includes("milk") || ln.includes("butter") || ln.includes("paneer")) return "0401";
  if (ln.includes("egg")) return "0407";
  if (ln.includes("bread")) return "1905";
  if (ln.includes("avocado") || ln.includes("apple")) return "0808";
  if (ln.includes("atta")) return "1101";
  if (ln.includes("oil")) return "1512";
  if (ln.includes("coffee")) return "0901";
  if (ln.includes("almond")) return "0802";
  if (ln.includes("cake") || ln.includes("biscuit") || ln.includes("ferrero")) return "1905";
  if (ln.includes("lay") || ln.includes("dorito") || ln.includes("chip")) return "2005";
  if (ln.includes("earbud")) return "8518";
  if (ln.includes("power bank")) return "8507";
  if (ln.includes("face wash") || ln.includes("aloe")) return "3304";
  if (gst === 0) return "0401";
  if (gst === 5) return "1101";
  if (gst === 12) return "2005";
  return "8518";
}

// Convert numeric INR amount to clean Indian English words
function numberToIndianWords(rawAmount) {
  const amount = Math.max(0, Number(rawAmount) || 0);
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigit = (n) => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`;
  };

  const threeDigit = (n) => {
    if (n === 0) return "";
    if (n < 100) return twoDigit(n);
    return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? " " + twoDigit(n % 100) : ""}`;
  };

  const toWords = (n) => {
    if (n === 0) return "Zero";
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    const parts = [];
    if (crore) parts.push(`${toWords(crore)} Crore`);
    if (lakh) parts.push(`${twoDigit(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigit(thousand)} Thousand`);
    if (rest) parts.push(threeDigit(rest));
    return parts.join(" ");
  };

  if (paise > 0) {
    return `Rupees ${toWords(rupees)} and ${twoDigit(paise)} Paise Only`;
  }
  return `Rupees ${toWords(rupees)} Only`;
}

// Deterministic Code128-inspired crisp SVG barcode bars from invoice ID
function ReceiptBarcode({ value = "PM-2026-0104" }) {
  const bars = useMemo(() => {
    const str = String(value || "PM-2026-0001");
    const widths = [];
    // Start guard
    widths.push({ w: 2, dark: true }, { w: 1, dark: false }, { w: 1, dark: true }, { w: 2, dark: false });
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      widths.push({ w: ((code % 3) + 1), dark: true });
      widths.push({ w: (((code >> 2) % 2) + 1), dark: false });
      widths.push({ w: (((code >> 3) % 3) + 1), dark: true });
      widths.push({ w: (((code >> 5) % 2) + 1), dark: false });
    }
    // End guard
    widths.push({ w: 2, dark: true }, { w: 1, dark: false }, { w: 2, dark: true });
    let x = 0;
    return {
      rects: widths.map((b, idx) => {
        const cur = x;
        x += b.w;
        return b.dark ? { key: idx, x: cur, w: b.w } : null;
      }).filter(Boolean),
      totalW: x
    };
  }, [value]);

  return (
    <svg
      className="tr-barcode-svg"
      viewBox={`0 0 ${bars.totalW} 38`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Barcode ${value}`}
    >
      {bars.rects.map((r) => (
        <rect key={r.key} x={r.x} y={0} width={r.w} height={38} fill="#111827" />
      ))}
    </svg>
  );
}

import { printHtmlDocument, printCurrentView } from "../utils/mobileExport";

// Isolated printer (Native Android PrintManager PDF dialog on APK, hidden iframe on Web)
function printReceiptNode(node, format) {
  if (!node) {
    printCurrentView(`Tax-Invoice-${format || "80mm"}`);
    return;
  }
  const pageSize = format === "58mm" ? "58mm auto" : format === "80mm" ? "80mm auto" : "A4 portrait";
  const bodyMax = format === "58mm" ? "54mm" : format === "80mm" ? "74mm" : "186mm";
  const margin = format === "a4" ? "12mm" : "2mm";

  const htmlDoc = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice</title>
  <style>
    @page { size: ${pageSize}; margin: ${margin}; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      background: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      display: flex;
      justify-content: center;
    }
    .print-wrap { width: 100%; max-width: ${bodyMax}; }
    .tr-paper {
      background: #fff;
      padding: ${format === "58mm" ? "8px 6px" : format === "80mm" ? "12px 10px" : "20px 24px"};
      box-shadow: none !important;
      border: ${format === "a4" ? "1px solid #cbd5e1" : "none"};
      border-radius: ${format === "a4" ? "10px" : "0"};
      margin: 0 !important;
    }
    .tr-paper::before, .tr-paper::after, .no-print { display: none !important; }
    .tr-seal { width: 46px; height: 46px; border-radius: 50%; overflow: hidden; margin: 0 auto 6px; border: 1.5px solid #ca8a04; background: #000; }
    .tr-seal img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .tr-brand-bn { text-align: center; font-size: ${format === "58mm" ? "15px" : "18px"}; font-weight: 900; margin: 0; color: #0f172a; }
    .tr-brand-en { text-align: center; font-size: 9px; font-weight: 700; letter-spacing: 0.08em; color: #475569; margin: 2px 0 3px; }
    .tr-addr { text-align: center; font-size: ${format === "58mm" ? "8px" : "9.5px"}; color: #64748b; line-height: 1.38; margin: 0 auto 8px; max-width: 240px; }
    .tr-tax-box, .tr-meta-box, .tr-summary-box { background: #f3f4f6; border-radius: 6px; padding: 7px 8px; margin-bottom: 7px; }
    .tr-kv-grid { display: grid; grid-template-columns: auto 1fr; gap: 3px 8px; align-items: center; font-size: ${format === "58mm" ? "8.5px" : "10px"}; }
    .tr-kv-grid span { color: #64748b; font-weight: 600; white-space: nowrap; }
    .tr-kv-grid strong { color: #0f172a; font-weight: 800; text-align: right; word-break: break-word; font-variant-numeric: tabular-nums; }
    .tr-kv-grid strong.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.96em; }
    .tr-kv-grid strong.blue { color: #1d4ed8; }
    .tr-memo-bar { text-align: center; background: #e5e7eb; border-radius: 5px; padding: 5px 8px; font-size: ${format === "58mm" ? "8.5px" : "9.5px"}; font-weight: 900; letter-spacing: 0.06em; color: #1f2937; margin-bottom: 7px; }
    .tr-table { width: 100%; table-layout: fixed; border-collapse: collapse; margin-bottom: 7px; font-variant-numeric: tabular-nums; }
    .tr-table th { font-size: ${format === "58mm" ? "7.5px" : "8.5px"}; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.03em; padding: 5px 2px; border-top: 1px dashed #cbd5e1; border-bottom: 1px solid #cbd5e1; }
    .tr-table td { font-size: ${format === "58mm" ? "8.5px" : "10px"}; padding: 6px 2px; border-bottom: 1px dashed #e2e8f0; vertical-align: top; color: #0f172a; }
    .tr-item-name { font-weight: 700; display: block; line-height: 1.28; }
    .tr-item-hsn { font-size: ${format === "58mm" ? "7.5px" : "8.5px"}; color: #64748b; display: block; margin-top: 1px; }
    .tr-sum-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: ${format === "58mm" ? "8.5px" : "10px"}; padding: 2.5px 0; color: #475569; font-variant-numeric: tabular-nums; }
    .tr-sum-row strong { color: #0f172a; font-weight: 700; white-space: nowrap; }
    .tr-sum-row.disc, .tr-sum-row.disc strong { color: #dc2626; font-weight: 800; }
    .tr-net-box { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 7px; padding: 8px 10px; margin-top: 6px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tr-net-box span { font-size: ${format === "58mm" ? "9.5px" : "11px"}; font-weight: 900; color: #0f172a; letter-spacing: 0.03em; }
    .tr-net-box strong { font-size: ${format === "58mm" ? "14px" : "18px"}; font-weight: 900; color: #0f172a; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .tr-words { font-size: ${format === "58mm" ? "8px" : "9.5px"}; font-style: italic; color: #475569; margin: 6px 2px 0; line-height: 1.35; }
    .tr-qr-wrap { text-align: center; padding: 10px 0 6px; }
    .tr-qr-box { display: inline-block; padding: 6px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; }
    .tr-upi-id { font-size: 8.5px; color: #64748b; font-weight: 700; margin-top: 4px; font-family: ui-monospace, monospace; }
    .tr-barcode-wrap { text-align: center; margin: 6px 0 8px; }
    .tr-barcode-svg { width: 100%; max-width: 190px; height: 34px; display: block; margin: 0 auto; }
    .tr-barcode-txt { font-size: 8.5px; font-weight: 800; letter-spacing: 0.14em; color: #1f2937; margin-top: 3px; font-family: ui-monospace, monospace; }
    .tr-policy { text-align: center; font-size: ${format === "58mm" ? "7.5px" : "8.5px"}; color: #64748b; line-height: 1.38; margin: 0 4px 8px; }
    .tr-thanks { text-align: center; font-size: ${format === "58mm" ? "9.5px" : "11px"}; font-weight: 900; letter-spacing: 0.04em; color: #0f172a; margin: 0 0 4px; }
    .tr-trust { display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 8px; color: #64748b; font-weight: 600; }
    .ta-r { text-align: right; }
    .ta-c { text-align: center; }
  </style>
</head>
<body>
  <div class="print-wrap">${node.outerHTML}</div>
</body>
</html>`;
  printHtmlDocument(htmlDoc, `Tax-Invoice-${format || "80mm"}`);
}

export default function ThermalReceipt({
  bill,
  settings,
  onEditBill,
  onNextBill
}) {
  const [format, setFormat] = useState("80mm");
  const [sharedOk, setSharedOk] = useState(false);
  const [posDevice, setPosDevice] = useState(() => getConnectedPosDevice());
  const [posPrinting, setPosPrinting] = useState(false);
  const [posNote, setPosNote] = useState("");
  const paperRef = useRef(null);

  useEffect(() => {
    return subscribePosStatus((dev) => setPosDevice(dev));
  }, []);

  if (!bill) return null;

  const discAmt = bill.isLiveDraft
    ? Math.max(0, Number(bill.discountAmount) || 0)
    : bill.discountAmount != null
      ? Math.min(bill.subtotal, Math.max(0, Number(bill.discountAmount)))
      : Math.max(0, bill.subtotal - bill.subtotal * (1 - (bill.discountPercent || 0) / 100));

  const taxableSub = Math.max(0, bill.subtotal - discAmt);
  const halfGst = (Number(bill.gstTotal) || 0) / 2;
  const exactTotal = taxableSub + (Number(bill.gstTotal) || 0);
  const roundOff = Math.round((bill.grandTotal - exactTotal) * 100) / 100;
  const totalQty = (bill.items || []).reduce((s, it) => s + (it.qty || 0), 0);
  const storeBn = settings?.storeName || "পৌমন মিনি মল";
  const storeSub = settings?.storeSub || "POUMON MINI MALL";
  const storeGstin = settings?.gstin || "19AABCP4821M1Z4";
  const storePhone = settings?.storePhone || "";
  const upiId = "poumonmall@upi";
  const upiUri = `upi://pay?pa=${upiId}&pn=${encodeURIComponent("Poumon Mini Mall")}&am=${bill.grandTotal.toFixed(2)}&cu=INR&tn=${encodeURIComponent(bill.billNo)}`;

  const shareText = [
    `*${storeBn}*`,
    `TAX INVOICE: ${bill.billNo}`,
    `Date: ${bill.date}`,
    `Customer: ${bill.customer}`,
    `Mode: ${bill.paymentMode}`,
    `---`,
    ...(bill.items || []).map((it) => `${it.name} x${it.qty} = ₹${(it.price * it.qty).toFixed(2)}`),
    `---`,
    discAmt > 0 ? `Discount: -₹${discAmt.toFixed(2)}` : null,
    `Taxable: ₹${taxableSub.toFixed(2)}`,
    `CGST + SGST: ₹${(Number(bill.gstTotal) || 0).toFixed(2)}`,
    `*NET AMOUNT: ₹${bill.grandTotal.toFixed(2)}*`,
    `Thank you for shopping at Poumon Mini Mall!`
  ]
    .filter(Boolean)
    .join("\n");

  const handlePrint = (e) => {
    e.stopPropagation();
    printReceiptNode(paperRef.current, format);
  };

  const handleSmartPrintReceipt = async (e) => {
    e.stopPropagation();
    const livePos = getConnectedPosDevice();
    if (!livePos) {
      setPosNote("Connect USB, Internet or Bluetooth");
      setTimeout(() => setPosNote(""), 3500);
      return;
    }
    if (!posPrinting) {
      setPosPrinting(true);
      setPosNote("");
      const res = await printViaConnectedPos(receipt, settings, format);
      setPosPrinting(false);
      if (res.ok) {
        setPosNote(`Printed on ${res.deviceName}`);
        setTimeout(() => setPosNote(""), 2600);
        return;
      }
      setPosNote(res.error || "Check USB / Internet / Bluetooth");
      setTimeout(() => setPosNote(""), 3200);
    }
  };

  const handleShare = async (e) => {
    e.stopPropagation();
    try {
      if (navigator.share) {
        await navigator.share({ title: `Invoice ${bill.billNo}`, text: shareText });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setSharedOk(true);
        setTimeout(() => setSharedOk(false), 1800);
      }
    } catch {
      // user cancelled share sheet
    }
  };

  const handleWhatsApp = (e) => {
    e.stopPropagation();
    const digits = String(bill.phone || "").replace(/\D/g, "");
    const phonePath = digits.length >= 10 ? (digits.length === 10 ? `91${digits}` : digits) : "";
    const url = `https://wa.me/${phonePath}?text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const isCompact = format === "58mm";
  const isA4 = format === "a4";

  return (
    <div className="tr-wrapper">
      {/* Top Format Switcher: 80mm Thermal | 58mm Thermal | A4 Invoice */}
      <div className="tr-format-bar no-print" onClick={(e) => e.stopPropagation()}>
        {FORMATS.map((f) => {
          const active = format === f.id;
          return (
            <button
              key={f.id}
              type="button"
              className={`tr-fmt-btn ${active ? "active" : ""}`}
              onClick={() => setFormat(f.id)}
            >
              {active && (
                <motion.span
                  layoutId="trFmtBg"
                  className="tr-fmt-bg"
                  transition={{ type: "spring", stiffness: 460, damping: 34 }}
                />
              )}
              <span className="tr-fmt-lbl">{f.label}</span>
            </button>
          );
        })}
      </div>

      {/* Status + Quick PDF/Share Row */}
      <div className="tr-util-row no-print" onClick={(e) => e.stopPropagation()}>
        <div className="tr-verified">
          <i className={bill.isLiveDraft ? "is-draft" : ""} />
          <span>{bill.isLiveDraft ? "Live Draft GST Bill" : "Verified GST E-Invoice"}</span>
        </div>
        <div className="tr-util-btns">
          <button type="button" className="tr-mini-pdf" onClick={handlePrint}>
            <FileText size={13} />
            <span>PDF</span>
          </button>
          <button type="button" className="tr-mini-share" onClick={handleShare}>
            <Share2 size={13} />
            <span>{sharedOk ? "Copied" : "Share"}</span>
          </button>
        </div>
      </div>

      {/* Receipt Paper Surface (serrated thermal edges on 80mm & 58mm) */}
      <div className={`tr-stage fmt-${format}`}>
        <div
          ref={paperRef}
          className={`tr-paper fmt-${format} ${bill.isLiveDraft ? "" : "clickable"}`}
          onClick={() => {
            if (!bill.isLiveDraft && onEditBill) onEditBill();
          }}
          title={bill.isLiveDraft ? "" : "Tap receipt to edit items in Cart"}
        >
          {!bill.isLiveDraft && (
            <div className="tr-edit-hint no-print">
              Tap receipt to edit items &amp; discount above
            </div>
          )}

          {/* Official Poumon Mini Mall Crest Seal */}
          <div className="tr-seal">
            <img src="/images/poumon-logo.jpg" alt="Poumon Mini Mall" />
          </div>

          {/* Store Header */}
          <h3 className="tr-brand-bn">{storeBn}</h3>
          <p className="tr-brand-en">({storeSub.toUpperCase()})</p>
          <p className="tr-addr">
            6/2/2, Ramkali Mukherjee Ln, Sinthee, Kolkata, West Bengal 700050
            {storePhone ? ` • Ph: ${storePhone}` : ""}
          </p>

          {/* Store CIN / GSTIN Box */}
          <div className="tr-tax-box">
            <div className="tr-kv-grid">
              <span>CIN</span>
              <strong className="mono">L51109WB1995PLC07204</strong>
              <span>GSTIN</span>
              <strong className="mono">{storeGstin}</strong>
            </div>
          </div>

          {/* Invoice Memo Banner */}
          <div className="tr-memo-bar">
            ** {bill.isLiveDraft && !bill.isEditingSaved ? "LIVE BILL DRAFT" : "TAX INVOICE / CASH MEMO"} **
          </div>

          {/* Bill Meta Details */}
          <div className="tr-meta-box">
            <div className="tr-kv-grid">
              <span>Bill No:</span>
              <strong className="mono">{bill.billNo}</strong>
              <span>Date &amp; Time:</span>
              <strong>{bill.date}</strong>
              <span>Cashier / POS:</span>
              <strong>Billing POS-01</strong>
              <span>Customer:</span>
              <strong className="blue">
                {bill.customer}
                {bill.phone ? ` (${bill.phone})` : ""}
              </strong>
              <span>Payment:</span>
              <strong>{bill.paymentMode}</strong>
            </div>
          </div>

          {/* Items Table */}
          <table className="tr-table">
            <colgroup>
              <col style={{ width: isCompact ? "44%" : "48%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: isCompact ? "21%" : "18%" }} />
              <col style={{ width: isCompact ? "24%" : "23%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>ITEM / HSN</th>
                <th className="ta-c">QTY</th>
                <th className="ta-r">RATE</th>
                <th className="ta-r">AMT (₹)</th>
              </tr>
            </thead>
            <tbody>
              {(bill.items || []).map((it, idx) => {
                const hsn = inferHsn(it.name, it.gst || 0);
                return (
                  <tr key={idx}>
                    <td>
                      <span className="tr-item-name">
                        {idx + 1}. {it.name}
                      </span>
                      <span className="tr-item-hsn">
                        HSN: {hsn} ({it.gst || 0}%)
                      </span>
                    </td>
                    <td className="ta-c">{it.qty}</td>
                    <td className="ta-r">{Number(it.price).toFixed(2)}</td>
                    <td className="ta-r">
                      <strong>{(it.price * it.qty).toFixed(2)}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Summary Totals Box */}
          <div className="tr-summary-box">
            <div className="tr-sum-row">
              <span>Total Items / Qty</span>
              <strong>
                {(bill.items || []).length} items / {totalQty} pcs
              </strong>
            </div>
            <div className="tr-sum-row">
              <span>Gross Total Amount</span>
              <strong>₹{bill.subtotal.toFixed(2)}</strong>
            </div>
            {discAmt > 0 && (
              <div className="tr-sum-row disc">
                <span>
                  {bill.discountMode === "flat"
                    ? "Special Discount (Flat)"
                    : `Special Discount (${bill.discountPercent}%)`}
                </span>
                <strong>−₹{discAmt.toFixed(2)}</strong>
              </div>
            )}
            <div className="tr-sum-row">
              <span>Taxable Value</span>
              <strong>₹{taxableSub.toFixed(2)}</strong>
            </div>
            <div className="tr-sum-row">
              <span>Central GST (CGST)</span>
              <strong>₹{halfGst.toFixed(2)}</strong>
            </div>
            <div className="tr-sum-row">
              <span>State GST (SGST)</span>
              <strong>₹{halfGst.toFixed(2)}</strong>
            </div>
            {Math.abs(roundOff) >= 0.005 && (
              <div className="tr-sum-row">
                <span>Round Off</span>
                <strong>
                  {roundOff >= 0 ? "+" : "−"}₹{Math.abs(roundOff).toFixed(2)}
                </strong>
              </div>
            )}

            <div className="tr-net-box">
              <span>NET AMOUNT</span>
              <strong>₹{bill.grandTotal.toFixed(2)}</strong>
            </div>

            <p className="tr-words">{numberToIndianWords(bill.grandTotal)}</p>
          </div>

          {/* Scannable UPI QR Code */}
          <div className="tr-qr-wrap">
            <div className="tr-qr-box">
              <QRCodeSVG
                value={upiUri}
                size={isCompact ? 92 : isA4 ? 116 : 108}
                level="M"
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>
            <div className="tr-upi-id">UPI ID: {upiId}</div>
          </div>

          {/* Deterministic Invoice Barcode */}
          <div className="tr-barcode-wrap">
            <ReceiptBarcode value={bill.billNo} />
            <div className="tr-barcode-txt">* {bill.billNo} *</div>
          </div>

          {/* Exchange Policy & Footer */}
          <p className="tr-policy">
            Goods once sold can be exchanged within 7 days with original tag and bill. No cash refunds.
          </p>
          <p className="tr-thanks">
            {settings?.footerNote || "THANK YOU! VISIT AGAIN!"}
          </p>
          <div className="tr-trust">
            <ShieldCheck size={11} color="#2563eb" />
            <span>Poumon Mini Mall POS • Safe &amp; Encrypted</span>
          </div>
        </div>
      </div>

      {/* Bottom 2x2 Action Grid */}
      <div className="tr-actions-grid no-print" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="tr-act-btn is-blue"
          disabled={posPrinting}
          onClick={handleSmartPrintReceipt}
          title={posDevice ? `Direct auto-print to ${posDevice.name}` : "Print receipt"}
        >
          <Printer size={15} />
          <span>
            {posPrinting
              ? "Printing..."
              : posNote
                ? posNote
                : posDevice
                  ? "Print (POS Auto)"
                  : "Print Receipt"}
          </span>
        </button>
        <button type="button" className="tr-act-btn is-wa" onClick={handleWhatsApp}>
          <MessageCircle size={15} />
          <span>WhatsApp</span>
        </button>
        <button type="button" className="tr-act-btn is-white" onClick={handlePrint}>
          <Download size={15} />
          <span>Save PDF</span>
        </button>
        <button
          type="button"
          className="tr-act-btn is-gray"
          onClick={() => onNextBill && onNextBill()}
        >
          <PlusCircle size={15} />
          <span>Next Bill</span>
        </button>
      </div>
    </div>
  );
}
