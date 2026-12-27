import React, { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, ChevronDown, FileText, FileSpreadsheet, FileJson, Printer } from "lucide-react";

const FORMATS = [
  { id: "pdf", label: "PDF Format", icon: Printer, cls: "dl-pdf" },
  { id: "xls", label: "Excel (.xls)", icon: FileSpreadsheet, cls: "dl-xls" },
  { id: "csv", label: "CSV (.csv)", icon: FileText, cls: "dl-csv" },
  { id: "json", label: "JSON (.json)", icon: FileJson, cls: "dl-json" },
  { id: "txt", label: "Text (.txt)", icon: FileText, cls: "dl-txt" }
];

export default function DownloadMenuButton({ onDownload, label = "Download", variant = "default" }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div className="dl-menu-wrap no-print" ref={wrapRef}>
      <button
        type="button"
        className={`dl-trigger-btn ${variant === "accent" ? "dl-accent" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <Download size={11} />
        <span>{label}</span>
        <ChevronDown size={11} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="dl-popover"
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.14 }}
          >
            <div className="dl-pop-title">Choose format</div>
            {FORMATS.map((fmt) => {
              const Icon = fmt.icon;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  className={`dl-pop-item ${fmt.cls}`}
                  onClick={() => {
                    setOpen(false);
                    if (onDownload) onDownload(fmt.id);
                  }}
                >
                  <Icon size={12} />
                  <span>{fmt.label}</span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
