// Unified Export & Print Helper — works seamlessly in BOTH Android APK (via window.AndroidExport)
// and desktop/mobile web browsers (Blob download + isolated iframe printing).

export function hasNativeAndroidExport() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.AndroidExport) &&
    typeof window.AndroidExport.saveAndShareFile === "function"
  );
}

/**
 * Saves CSV / XLS / JSON / TXT / Backup file.
 * On Android APK: saves directly to Downloads/PoumonMiniMall/ AND opens Share Sheet.
 * On Web Browser: triggers standard Blob download.
 */
export function saveTextExport(content, filename, mimeType = "text/plain;charset=utf-8", shareAfter = true) {
  const safeName = String(filename || "poumon-export.txt").replace(/[\\/:*?"<>|]+/g, "-");
  const text = typeof content === "string" ? content : String(content ?? "");
  if (hasNativeAndroidExport()) {
    try {
      window.AndroidExport.saveAndShareFile(safeName, mimeType, text, Boolean(shareAfter));
      return true;
    } catch {
      // fall through to web fallback
    }
  }
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return true;
}

/**
 * Prints or saves an HTML document as PDF.
 * On Android APK: launches real Android System Print / Save-as-PDF dialog via PrintManager.
 * On Web Browser: prints via isolated hidden iframe.
 */
export function printHtmlDocument(docHtml, jobName = "Poumon-Mini-Mall") {
  const safeJob = String(jobName || "Poumon-Mini-Mall").slice(0, 64);
  if (
    typeof window !== "undefined" &&
    window.AndroidExport &&
    typeof window.AndroidExport.printHtml === "function"
  ) {
    try {
      window.AndroidExport.printHtml(String(docHtml || ""), safeJob);
      return true;
    } catch {
      // fall through
    }
  }
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const iDoc = iframe.contentWindow.document;
  iDoc.open();
  iDoc.write(docHtml);
  iDoc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1200);
    }
  }, 180);
  return true;
}

/**
 * Prints the current page/view or saves as PDF.
 */
export function printCurrentView(jobName = "Poumon-Mini-Mall") {
  const safeJob = String(jobName || "Poumon-Mini-Mall").slice(0, 64);
  if (
    typeof window !== "undefined" &&
    window.AndroidExport &&
    typeof window.AndroidExport.printCurrentPage === "function"
  ) {
    try {
      window.AndroidExport.printCurrentPage(safeJob);
      return true;
    } catch {
      // fall through
    }
  }
  window.print();
  return true;
}
