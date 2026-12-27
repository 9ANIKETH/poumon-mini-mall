// Shared live POS hardware connection registry & ESC/POS binary receipt builder
// Supports direct printing to WebUSB, Web Bluetooth (GATT), and Web Serial thermal printers.
// Falls back cleanly to browser isolated-iframe Print/PDF when no POS machine is connected.

let _currentPos = null; // { mode: "usb"|"bt"|"serial", name: string, device: any }
const _listeners = new Set();

export function getConnectedPosDevice() {
  return _currentPos;
}

export function setConnectedPosDevice(conn) {
  _currentPos = conn || null;
  _listeners.forEach((fn) => {
    try {
      fn(_currentPos);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function clearConnectedPosDevice() {
  setConnectedPosDevice(null);
}

export function subscribePosStatus(listener) {
  _listeners.add(listener);
  return () => _listeners.delete(listener);
}

function padRight(str, len) {
  const s = String(str ?? "").slice(0, len);
  return s + " ".repeat(Math.max(0, len - s.length));
}

function padLeft(str, len) {
  const s = String(str ?? "").slice(0, len);
  return " ".repeat(Math.max(0, len - s.length)) + s;
}

function lrLine(left, right, width) {
  const r = String(right ?? "");
  const maxL = Math.max(4, width - r.length - 1);
  return padRight(left, maxL) + " " + r;
}

function safeAscii(text) {
  // Replace ₹ and non-ASCII symbols cleanly for classic ESC/POS codepage compatibility
  return String(text ?? "")
    .replace(/₹/g, "Rs.")
    .replace(/[•·]/g, "-")
    .replace(/[^\x20-\x7E\n]/g, "");
}

/**
 * Generates raw ESC/POS binary bytes for 58mm (32 cols) or 80mm (48 cols) thermal printers.
 */
export function buildEscPosReceiptBytes(receipt, settings = {}, format = "80mm") {
  const width = format === "58mm" ? 32 : 48;
  const divider = "-".repeat(width) + "\n";
  const eqDivider = "=".repeat(width) + "\n";

  const bytes = [];
  const push = (...arr) => bytes.push(...arr);
  const enc = new TextEncoder();
  const text = (str) => push(...enc.encode(safeAscii(str)));

  // ESC @ (Initialize printer)
  push(0x1b, 0x40);
  // Center align + Bold + Double height title
  push(0x1b, 0x61, 0x01);
  push(0x1b, 0x45, 0x01);
  push(0x1d, 0x21, 0x11);
  text(`${settings.storeSub?.split("•")[0]?.trim() || "POUMON MINI MALL"}\n`);
  push(0x1d, 0x21, 0x00);
  push(0x1b, 0x45, 0x00);
  text(`GSTIN: ${settings.gstin || "19AABCP4821M1Z4"}\n`);
  if (settings.storePhone) text(`Ph: ${settings.storePhone}\n`);
  text("** TAX INVOICE / CASH MEMO **\n");
  text(divider);

  // Left align metadata
  push(0x1b, 0x61, 0x00);
  text(lrLine("Bill No:", receipt.billNo || "N/A", width) + "\n");
  text(lrLine("Date:", receipt.date || new Date().toLocaleString(), width) + "\n");
  text(lrLine("Customer:", receipt.customer || "Walk-in", width) + "\n");
  text(lrLine("Payment:", receipt.paymentMode || "UPI", width) + "\n");
  text(divider);

  // Items header
  push(0x1b, 0x45, 0x01);
  text(lrLine("ITEM (QTY x RATE)", "AMOUNT", width) + "\n");
  push(0x1b, 0x45, 0x00);
  text(divider);

  const items = Array.isArray(receipt.items) ? receipt.items : [];
  for (const it of items) {
    const qty = Number(it.qty) || 1;
    const rate = Number(it.price) || 0;
    const amt = (qty * rate).toFixed(2);
    const label = `${it.name || "Item"} (${qty}x${rate})`;
    text(lrLine(label, `Rs.${amt}`, width) + "\n");
  }
  text(divider);

  const subtotal = Number(receipt.subtotal) || 0;
  const gst = Number(receipt.gstTotal) || 0;
  const halfGst = (gst / 2).toFixed(2);
  const grand = Number(receipt.grandTotal) || 0;

  text(lrLine("Subtotal", `Rs.${subtotal.toFixed(2)}`, width) + "\n");
  if (receipt.discountPercent > 0 || receipt.discountAmount > 0) {
    const discTxt =
      receipt.discountMode === "flat" && receipt.discountAmount
        ? `-Rs.${Number(receipt.discountAmount).toFixed(2)}`
        : `${receipt.discountPercent}% OFF`;
    text(lrLine("Discount", discTxt, width) + "\n");
  }
  text(lrLine("CGST", `Rs.${halfGst}`, width) + "\n");
  text(lrLine("SGST", `Rs.${halfGst}`, width) + "\n");
  text(eqDivider);

  // Bold Net Total
  push(0x1b, 0x45, 0x01);
  push(0x1d, 0x21, 0x01);
  text(lrLine("NET TOTAL", `Rs.${grand.toFixed(2)}`, width) + "\n");
  push(0x1d, 0x21, 0x00);
  push(0x1b, 0x45, 0x00);
  text(eqDivider);

  // Footer
  push(0x1b, 0x61, 0x01);
  text(`${settings.footerNote || "Thank you for shopping!"}\n`);
  text("Powered by Poumon Mini Mall POS\n\n\n\n");

  // GS V 66 0 (Feed & partial paper cut)
  push(0x1d, 0x56, 0x42, 0x00);
  return new Uint8Array(bytes);
}

/**
 * Attempts direct printing to the currently connected USB / Bluetooth / Serial POS printer.
 */
export async function printViaConnectedPos(receipt, settings = {}, format = "80mm") {
  const conn = _currentPos;
  if (!conn || !conn.device) {
    return { ok: false, reason: "no-device" };
  }

  const data = buildEscPosReceiptBytes(receipt, settings, format);

  try {
    if (conn.mode === "usb") {
      const dev = conn.device;
      if (!dev.opened) await dev.open();
      if (!dev.configuration) await dev.selectConfiguration(1);
      const iface =
        dev.configuration.interfaces.find((i) =>
          i.alternates.some((a) => a.endpoints.some((e) => e.direction === "out"))
        ) || dev.configuration.interfaces[0];
      if (!iface) return { ok: false, reason: "usb-no-iface" };
      await dev.claimInterface(iface.interfaceNumber);
      const alt = iface.alternates.find((a) =>
        a.endpoints.some((e) => e.direction === "out")
      );
      const ep = alt?.endpoints.find((e) => e.direction === "out");
      if (!ep) return { ok: false, reason: "usb-no-out" };
      await dev.transferOut(ep.endpointNumber, data);
      return { ok: true, deviceName: conn.name, mode: "USB" };
    }

    if (conn.mode === "bt") {
      const dev = conn.device;
      const server = dev.gatt?.connected ? dev.gatt : await dev.gatt.connect();
      const services = await server.getPrimaryServices();
      let writable = null;
      for (const svc of services) {
        try {
          const chars = await svc.getCharacteristics();
          const hit = chars.find(
            (c) => c.properties?.writeWithoutResponse || c.properties?.write
          );
          if (hit) {
            writable = hit;
            break;
          }
        } catch {
          // continue searching services
        }
      }
      if (!writable) return { ok: false, reason: "bt-no-char" };
      const chunkSize = 100;
      for (let i = 0; i < data.length; i += chunkSize) {
        const chunk = data.slice(i, i + chunkSize);
        if (writable.properties.writeWithoutResponse) {
          await writable.writeValueWithoutResponse(chunk);
        } else {
          await writable.writeValue(chunk);
        }
      }
      return { ok: true, deviceName: conn.name, mode: "Bluetooth" };
    }

    if (conn.mode === "serial") {
      const port = conn.device;
      if (!port.writable) {
        await port.open({ baudRate: 9600 });
      }
      const writer = port.writable.getWriter();
      try {
        await writer.write(data);
      } finally {
        writer.releaseLock();
      }
      return { ok: true, deviceName: conn.name, mode: "Serial" };
    }

    return { ok: false, reason: "unsupported-mode" };
  } catch (err) {
    return { ok: false, reason: "transfer-failed", message: err?.message || "" };
  }
}
