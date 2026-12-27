// Frontend SQLite client bridge — talks to local Node.js SQLite server via Vite proxy (/api/db).
// Falls back cleanly to localStorage if the local SQLite server isn't running.

const DB_BASE = "/api/db";

let _sqliteOnline = false;
const _statusListeners = new Set();

export function isSqliteOnline() {
  return _sqliteOnline;
}

export function subscribeSqliteStatus(fn) {
  _statusListeners.add(fn);
  return () => _statusListeners.delete(fn);
}

function setOnline(flag, meta = {}) {
  _sqliteOnline = Boolean(flag);
  _statusListeners.forEach((fn) => {
    try {
      fn({ online: _sqliteOnline, ...meta });
    } catch {
      // ignore listener errors
    }
  });
}

export async function fetchSqliteHealth() {
  try {
    const res = await fetch(`${DB_BASE}/health`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.ok) {
      setOnline(true, data);
      return data;
    }
  } catch {
    setOnline(false);
  }
  return null;
}

export async function loadAllFromSqlite() {
  try {
    const res = await fetch(`${DB_BASE}/all`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.ok) {
      setOnline(true, data);
      return data;
    }
  } catch {
    setOnline(false);
  }
  return null;
}

// Debounced batch writer so rapid React state updates commit together cleanly in one transaction
let _pendingPayload = {};
let _flushTimer = null;

function mergePayload(next) {
  for (const [k, v] of Object.entries(next || {})) {
    if (k === "kv" && v && typeof v === "object") {
      _pendingPayload.kv = { ...(_pendingPayload.kv || {}), ...v };
    } else if (v !== undefined) {
      _pendingPayload[k] = v;
    }
  }
}

export function queueSqliteSync(partialPayload, immediate = false) {
  mergePayload(partialPayload);
  if (_flushTimer) {
    clearTimeout(_flushTimer);
    _flushTimer = null;
  }
  if (immediate) {
    return flushSqliteSync();
  }
  _flushTimer = setTimeout(() => {
    flushSqliteSync();
  }, 260);
  return undefined;
}

export async function flushSqliteSync() {
  const payload = _pendingPayload;
  if (!payload || Object.keys(payload).length === 0) return null;
  _pendingPayload = {};
  try {
    const res = await fetch(`${DB_BASE}/sync`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.ok) {
      setOnline(true, data);
      return data;
    }
  } catch {
    setOnline(false);
  }
  return null;
}

export async function triggerSqliteFileBackup() {
  try {
    const res = await fetch(`${DB_BASE}/backup`, { method: "POST" });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.ok) setOnline(true, data);
    return data;
  } catch {
    return null;
  }
}
