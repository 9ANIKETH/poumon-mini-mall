import { saveTextExport, printHtmlDocument } from "./mobileExport";

function triggerDownload(content, filename, mimeType) {
  saveTextExport(content, filename, mimeType, true);
}

function escapeCsvCell(val) {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const headers = Array.from(
    rows.reduce((set, r) => {
      Object.keys(r || {}).forEach((k) => set.add(k));
      return set;
    }, new Set())
  );
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(typeof row[h] === "object" ? JSON.stringify(row[h]) : row[h])).join(","));
  }
  return lines.join("\n");
}

export function rowsToExcelHtml(rows, sheetName = "Sheet1") {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const headers = Array.from(
    rows.reduce((set, r) => {
      Object.keys(r || {}).forEach((k) => set.add(k));
      return set;
    }, new Set())
  );
  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const thead = `<tr>${headers.map((h) => `<th style="background:#0f172a;color:#fff;padding:6px;border:1px solid #cbd5e1;">${esc(h)}</th>`).join("")}</tr>`;
  const tbody = rows
    .map(
      (r) =>
        `<tr>${headers
          .map((h) => `<td style="padding:5px;border:1px solid #cbd5e1;">${esc(typeof r[h] === "object" ? JSON.stringify(r[h]) : r[h])}</td>`)
          .join("")}</tr>`
    )
    .join("");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table border="1" data-sheet="${esc(sheetName)}">${thead}${tbody}</table></body></html>`;
}

export function rowsToText(rows, title = "Poumon Mini Mall Export") {
  const header = `${title}\n${"=".repeat(Math.min(54, Math.max(24, title.length)))}\n`;
  if (!Array.isArray(rows) || rows.length === 0) return `${header}No records.\n`;
  return (
    header +
    rows
      .map((r, i) => {
        const kv = Object.entries(r)
          .map(([k, v]) => `  ${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
          .join("\n");
        return `[#${i + 1}]\n${kv}`;
      })
      .join("\n\n") +
    "\n"
  );
}

function escHtml(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function prettifyKey(key) {
  return String(key)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatCellValue(key, val) {
  if (val === null || val === undefined || val === "") return "—";
  if (Array.isArray(val)) {
    return val
      .map((it) => {
        if (it && typeof it === "object") {
          const nm = it.name || it.item || it.title || "Item";
          const q = it.qty ? ` ×${it.qty}` : "";
          return `${nm}${q}`;
        }
        return String(it);
      })
      .join(", ");
  }
  if (typeof val === "object") return JSON.stringify(val);
  const lk = String(key).toLowerCase();
  const isMoneyKey =
    /(total|amount|price|cost|tax|gst|cgst|sgst|revenue|profit|market|rate|subtotal|taxable)/.test(lk) &&
    !/(percent|pct|slab|qty|stock)/.test(lk);
  if (isMoneyKey && !isNaN(Number(val))) {
    const num = Number(val);
    return `₹${num.toLocaleString("en-IN", {
      minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
      maximumFractionDigits: 2
    })}`;
  }
  if (/percent|pct/.test(lk) && !String(val).includes("%")) {
    return `${val}%`;
  }
  return String(val);
}

export function printSectionAsPdf(title, rows = []) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const headers = Array.from(
    safeRows.reduce((set, r) => {
      Object.keys(r || {}).forEach((k) => {
        if (k !== "id" && k !== "image" && k !== "tab") set.add(k);
      });
      return set;
    }, new Set())
  );

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  // Auto-compute summary total if a money total column exists
  const totalKey = headers.find((h) => /^(grandTotal|invoiceTotal|revenue|totalGst|amount|sellPrice)$/i.test(h));
  const sumTotal = totalKey
    ? safeRows.reduce((s, r) => s + (Number(r[totalKey]) || 0), 0)
    : null;
  const gstSum = headers.includes("gstTotal")
    ? safeRows.reduce((s, r) => s + (Number(r.gstTotal) || 0), 0)
    : headers.includes("totalGst")
      ? safeRows.reduce((s, r) => s + (Number(r.totalGst) || 0), 0)
      : null;

  const isNumericCol = (h) =>
    /(total|amount|price|cost|tax|gst|cgst|sgst|revenue|profit|market|rate|subtotal|taxable|qty|stock)/i.test(h);

  const summaryBoxes = [
    `<div class="kpi"><small>Records</small><strong>${safeRows.length}</strong></div>`
  ];
  if (sumTotal !== null && !isNaN(sumTotal)) {
    summaryBoxes.push(
      `<div class="kpi kpi-green"><small>${escHtml(prettifyKey(totalKey))}</small><strong>₹${sumTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>`
    );
  }
  if (gstSum !== null && !isNaN(gstSum) && totalKey !== "totalGst") {
    summaryBoxes.push(
      `<div class="kpi kpi-amber"><small>Total GST</small><strong>₹${gstSum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>`
    );
  }

  const theadHtml = headers
    .map((h) => `<th class="${isNumericCol(h) ? "num" : ""}">${escHtml(prettifyKey(h))}</th>`)
    .join("");

  const tbodyHtml =
    safeRows.length === 0
      ? `<tr><td colspan="${Math.max(1, headers.length)}" style="text-align:center;padding:24px;color:#64748b;">No records available for this section.</td></tr>`
      : safeRows
          .map(
            (r) =>
              `<tr>${headers
                .map(
                  (h) =>
                    `<td class="${isNumericCol(h) ? "num" : ""}">${escHtml(formatCellValue(h, r[h]))}</td>`
                )
                .join("")}</tr>`
          )
          .join("");

  const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escHtml(title)} — Poumon Mini Mall</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #fff; }
  .sheet { border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; }
  .accent { height: 7px; background: linear-gradient(90deg, #ffe252 0%, #0c831f 100%); }
  .inner { padding: 20px 22px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 16px; }
  .brand h1 { margin: 0; font-size: 22px; font-weight: 900; color: #0f172a; }
  .brand p { margin: 3px 0 0; font-size: 11px; color: #475569; font-weight: 600; }
  .badge-col { text-align: right; }
  .badge { display: inline-block; background: #ecfdf5; color: #0c831f; border: 1px solid #86efac; font-size: 10px; font-weight: 900; letter-spacing: 0.06em; padding: 4px 10px; border-radius: 999px; text-transform: uppercase; }
  .meta { margin-top: 6px; font-size: 10.5px; color: #64748b; font-weight: 600; }
  .report-title { font-size: 16px; font-weight: 900; color: #0f172a; margin: 0 0 12px; }
  .kpis { display: flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
  .kpi { flex: 1; min-width: 120px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; }
  .kpi-green { background: #ecfdf5; border-color: #bbf7d0; }
  .kpi-amber { background: #fffbeb; border-color: #fde68a; }
  .kpi small { display: block; font-size: 9.5px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
  .kpi strong { display: block; margin-top: 3px; font-size: 16px; font-weight: 900; color: #0f172a; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  thead th { background: #0f172a; color: #fff; padding: 8px 7px; text-align: left; font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.03em; }
  thead th:first-child { border-radius: 6px 0 0 0; }
  thead th:last-child { border-radius: 0 6px 0 0; }
  tbody td { padding: 8px 7px; border-bottom: 1px solid #e2e8f0; vertical-align: top; color: #1e293b; font-variant-numeric: tabular-nums; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  .num { text-align: right; white-space: nowrap; }
  .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 22px; padding-top: 12px; border-top: 1px dashed #cbd5e1; font-size: 10px; color: #64748b; }
  .sign { text-align: center; }
  .sign-line { width: 120px; border-bottom: 1px solid #475569; height: 22px; margin-bottom: 4px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="accent"></div>
    <div class="inner">
      <div class="header">
        <div class="brand">
          <h1>পৌমন মিনি মল</h1>
          <p>Poumon Mini Mall • Retail POS &amp; Analytics</p>
          <p>GSTIN: 19AABCP4821M1Z4</p>
        </div>
        <div class="badge-col">
          <span class="badge">PDF Report</span>
          <div class="meta">Generated: ${escHtml(dateStr)} • ${escHtml(timeStr)}</div>
        </div>
      </div>

      <h2 class="report-title">${escHtml(title)}</h2>
      <div class="kpis">${summaryBoxes.join("")}</div>

      <table>
        <thead><tr>${theadHtml}</tr></thead>
        <tbody>${tbodyHtml}</tbody>
      </table>

      <div class="footer">
        <div>
          <strong style="color:#0f172a;display:block;margin-bottom:2px;">Thank you • Poumon Mini Mall POS</strong>
          <span>This document contains only the selected "${escHtml(title)}" section.</span>
        </div>
        <div class="sign">
          <div class="sign-line"></div>
          <span>Authorized Signatory</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  printHtmlDocument(docHtml, title || "Poumon-Report");
}

export function downloadDataset(format, baseName, rows, title) {
  const safeBase = baseName.replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  if (format === "pdf") {
    printSectionAsPdf(title || safeBase, rows);
    return;
  }
  if (format === "csv") {
    triggerDownload(rowsToCsv(rows), `${safeBase}.csv`, "text/csv;charset=utf-8;");
    return;
  }
  if (format === "json") {
    triggerDownload(JSON.stringify(rows, null, 2), `${safeBase}.json`, "application/json;charset=utf-8;");
    return;
  }
  if (format === "xls") {
    triggerDownload(rowsToExcelHtml(rows, title || safeBase), `${safeBase}.xls`, "application/vnd.ms-excel;charset=utf-8;");
    return;
  }
  if (format === "txt") {
    triggerDownload(rowsToText(rows, title || safeBase), `${safeBase}.txt`, "text/plain;charset=utf-8;");
  }
}

export function parseCsvLine(line, delimiter = ",") {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseUploadedFileContent(fileName, text) {
  const lower = (fileName || "").toLowerCase();

  if (lower.endsWith(".json")) {
    const data = JSON.parse(text);
    return { type: "json", data };
  }

  if (lower.endsWith(".xls") || lower.endsWith(".html") || text.trim().startsWith("<html")) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    const trs = Array.from(doc.querySelectorAll("table tr"));
    if (trs.length < 2) throw new Error("No table rows found in Excel file.");
    const headers = Array.from(trs[0].querySelectorAll("th,td")).map((c) => c.textContent.trim());
    const rows = trs.slice(1).map((tr) => {
      const cells = Array.from(tr.querySelectorAll("td,th")).map((c) => c.textContent.trim());
      const obj = {};
      headers.forEach((h, i) => {
        if (h) obj[h] = cells[i] ?? "";
      });
      return obj;
    });
    return { type: "rows", rows };
  }

  // CSV / TSV / TXT
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw new Error("File needs a header row and at least 1 data row.");
  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const headers = parseCsvLine(lines[0], delimiter).map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const vals = parseCsvLine(line, delimiter);
    const obj = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = (vals[i] ?? "").trim();
    });
    return obj;
  });
  return { type: "rows", rows };
}

export function normalizeImportedProduct(row) {
  const name = row.name || row.Name || row.item || row.Item;
  if (!name) return null;
  const price = Number(row.price ?? row.Price ?? row.sellingPrice ?? 0);
  if (!price || price <= 0) return null;
  const cost = Number(row.cost ?? row.Cost ?? row.costPrice) || Math.round(price * 0.78);
  return {
    id: Number(row.id) || Date.now() + Math.floor(Math.random() * 10000),
    sku: row.sku || row.SKU || `PM-${Math.floor(100 + Math.random() * 899)}`,
    name: String(name).trim(),
    unit: row.unit || row.Unit || "1 pc",
    price,
    mrp: Number(row.mrp ?? row.MRP) || Math.round(price * 1.1),
    cost,
    gst: Number(row.gst ?? row.GST ?? 0),
    stock: Number(row.stock ?? row.Stock ?? 20),
    expiry: row.expiry || row.Expiry || "2027-06-30",
    image: row.image || "/images/chips.jpg",
    group: row.group || row.Department || "snacks",
    tab: row.tab || "all"
  };
}

export function normalizeImportedBill(row) {
  const billNo = row.billNo || row.BillNo;
  if (!billNo) return null;
  const subtotal = Number(row.subtotal ?? row.Subtotal ?? row.grandTotal ?? 0);
  const gstTotal = Number(row.gstTotal ?? row.GST ?? 0);
  const costTotal = Number(row.costTotal ?? row.Cost ?? Math.round(subtotal * 0.75));
  const discountPercent = Number(row.discountPercent ?? row.Discount ?? 0);
  const grandTotal = Number(row.grandTotal ?? row.GrandTotal ?? subtotal + gstTotal);
  let items = [];
  if (Array.isArray(row.items)) {
    items = row.items;
  } else if (typeof row.items === "string") {
    try {
      items = JSON.parse(row.items);
    } catch {
      items = [];
    }
  }
  return {
    billNo: String(billNo),
    date: row.date || row.Date || "Imported",
    customer: row.customer || row.Customer || "Walk-in Customer",
    paymentMode: row.paymentMode || row.PaymentMode || "UPI",
    discountPercent,
    subtotal,
    gstTotal,
    costTotal,
    grandTotal,
    items
  };
}
