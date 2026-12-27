// Poumon Mini Mall — Local SQLite Database Server (Node.js built-in node:sqlite)
// Zero external dependencies. Persists ALL app data to poumon_mini_mall/data/poumon.db
// Binds strictly to 127.0.0.1:5174 (proxied via Vite /api/db).

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "data");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const DB_PATH = path.join(DATA_DIR, "poumon.db");
const PORT = Number(process.env.POUMON_DB_PORT || 5174);

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA synchronous = NORMAL;");

// Normalized tables covering the entire Poumon Mini Mall POS database
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT,
    name TEXT NOT NULL,
    group_id TEXT,
    tab TEXT,
    unit TEXT,
    price REAL DEFAULT 0,
    mrp REAL DEFAULT 0,
    cost REAL DEFAULT 0,
    gst REAL DEFAULT 0,
    stock INTEGER DEFAULT 0,
    expiry TEXT,
    image TEXT,
    batches_json TEXT,
    raw_json TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bills (
    bill_no TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    date TEXT,
    party TEXT,
    payment_mode TEXT,
    status TEXT,
    subtotal REAL DEFAULT 0,
    gst_total REAL DEFAULT 0,
    cost_total REAL DEFAULT 0,
    grand_total REAL DEFAULT 0,
    items_json TEXT,
    raw_json TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    more TEXT,
    images_json TEXT,
    sort_order INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kv_store (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function getCounts() {
  const prod = db.prepare("SELECT COUNT(*) AS c FROM products").get().c;
  const walkin = db.prepare("SELECT COUNT(*) AS c FROM bills WHERE kind = 'walkin'").get().c;
  const stockin = db.prepare("SELECT COUNT(*) AS c FROM bills WHERE kind = 'stock-in'").get().c;
  const online = db.prepare("SELECT COUNT(*) AS c FROM bills WHERE kind = 'online'").get().c;
  const cats = db.prepare("SELECT COUNT(*) AS c FROM categories").get().c;
  const kv = db.prepare("SELECT COUNT(*) AS c FROM kv_store").get().c;
  const sizeBytes = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
  return { products: prod, walkin, stockin, online, categories: cats, kv, sizeBytes };
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > 20 * 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function loadAllData() {
  const products = db
    .prepare("SELECT raw_json FROM products ORDER BY sort_order ASC")
    .all()
    .map((r) => JSON.parse(r.raw_json));

  const bills = db
    .prepare("SELECT raw_json FROM bills WHERE kind = 'walkin' ORDER BY sort_order ASC")
    .all()
    .map((r) => JSON.parse(r.raw_json));

  const stockInBills = db
    .prepare("SELECT raw_json FROM bills WHERE kind = 'stock-in' ORDER BY sort_order ASC")
    .all()
    .map((r) => JSON.parse(r.raw_json));

  const onlineBills = db
    .prepare("SELECT raw_json FROM bills WHERE kind = 'online' ORDER BY sort_order ASC")
    .all()
    .map((r) => JSON.parse(r.raw_json));

  const categories = db
    .prepare("SELECT id, title, more, images_json FROM categories ORDER BY sort_order ASC")
    .all()
    .map((r) => ({
      id: r.id,
      title: r.title,
      more: r.more || "0 items",
      images: JSON.parse(r.images_json || "[]")
    }));

  const kvRows = db.prepare("SELECT key, value_json FROM kv_store").all();
  const kv = {};
  for (const row of kvRows) {
    try {
      kv[row.key] = JSON.parse(row.value_json);
    } catch {
      kv[row.key] = null;
    }
  }

  return {
    ok: true,
    engine: "sqlite",
    file: "data/poumon.db",
    counts: getCounts(),
    products,
    bills,
    stockInBills,
    onlineBills,
    categories,
    kv
  };
}

function replaceProducts(list) {
  const now = new Date().toISOString();
  const del = db.prepare("DELETE FROM products");
  const ins = db.prepare(`
    INSERT INTO products (id, sku, name, group_id, tab, unit, price, mrp, cost, gst, stock, expiry, image, batches_json, raw_json, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  del.run();
  list.forEach((p, idx) => {
    ins.run(
      String(p.id),
      String(p.sku || ""),
      String(p.name || ""),
      String(p.group || ""),
      String(p.tab || "all"),
      String(p.unit || ""),
      Number(p.price) || 0,
      Number(p.mrp) || 0,
      Number(p.cost) || 0,
      Number(p.gst) || 0,
      Number(p.stock) || 0,
      String(p.expiry || "N/A"),
      String(p.image || ""),
      JSON.stringify(p.batches || []),
      JSON.stringify(p),
      idx,
      now
    );
  });
}

function replaceBillsByKind(kind, list) {
  const now = new Date().toISOString();
  db.prepare("DELETE FROM bills WHERE kind = ?").run(kind);
  const ins = db.prepare(`
    INSERT OR REPLACE INTO bills (bill_no, kind, date, party, payment_mode, status, subtotal, gst_total, cost_total, grand_total, items_json, raw_json, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  list.forEach((b, idx) => {
    const billNo = String(b.billNo || `${kind}-${idx}`);
    ins.run(
      billNo,
      kind,
      String(b.date || ""),
      String(b.customer || b.party || ""),
      String(b.paymentMode || ""),
      String(b.status || ""),
      Number(b.subtotal) || 0,
      Number(b.gstTotal) || 0,
      Number(b.costTotal) || 0,
      Number(b.grandTotal) || 0,
      JSON.stringify(b.items || []),
      JSON.stringify(b),
      idx,
      now
    );
  });
}

function replaceCategories(list) {
  const now = new Date().toISOString();
  db.prepare("DELETE FROM categories").run();
  const ins = db.prepare(`
    INSERT INTO categories (id, title, more, images_json, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  list.forEach((c, idx) => {
    ins.run(
      String(c.id),
      String(c.title || c.id),
      String(c.more || "0 items"),
      JSON.stringify(c.images || []),
      idx,
      now
    );
  });
}

function upsertKv(kvObj) {
  const now = new Date().toISOString();
  const ins = db.prepare(`
    INSERT INTO kv_store (key, value_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
  `);
  for (const [k, v] of Object.entries(kvObj)) {
    if (v === undefined) continue;
    ins.run(String(k), JSON.stringify(v), now);
  }
}

function syncPayload(payload) {
  db.exec("BEGIN TRANSACTION;");
  try {
    if (Array.isArray(payload.products)) replaceProducts(payload.products);
    if (Array.isArray(payload.bills)) replaceBillsByKind("walkin", payload.bills);
    if (Array.isArray(payload.stockInBills)) replaceBillsByKind("stock-in", payload.stockInBills);
    if (Array.isArray(payload.onlineBills)) replaceBillsByKind("online", payload.onlineBills);
    if (Array.isArray(payload.categories)) replaceCategories(payload.categories);
    if (payload.kv && typeof payload.kv === "object") upsertKv(payload.kv);
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    const p = url.pathname;

    if (p === "/api/db/health" && req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        engine: "sqlite",
        file: "data/poumon.db",
        counts: getCounts()
      });
    }

    if (p === "/api/db/all" && req.method === "GET") {
      return sendJson(res, 200, loadAllData());
    }

    if (p === "/api/db/sync" && (req.method === "PUT" || req.method === "POST")) {
      const payload = await readBody(req);
      syncPayload(payload || {});
      return sendJson(res, 200, { ok: true, counts: getCounts() });
    }

    if (p === "/api/db/backup" && req.method === "POST") {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const dest = path.join(BACKUP_DIR, `poumon-${stamp}.db`);
      db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      fs.copyFileSync(DB_PATH, dest);
      return sendJson(res, 200, {
        ok: true,
        backupFile: `data/backups/${path.basename(dest)}`,
        counts: getCounts()
      });
    }

    if (p === "/api/db/export" && req.method === "GET") {
      db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      const bin = fs.readFileSync(DB_PATH);
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="poumon.db"',
        "Content-Length": String(bin.length)
      });
      res.end(bin);
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not found" });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err?.message || "SQLite error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[Poumon SQLite] Ready on http://127.0.0.1:${PORT} -> ${DB_PATH}`);
});
