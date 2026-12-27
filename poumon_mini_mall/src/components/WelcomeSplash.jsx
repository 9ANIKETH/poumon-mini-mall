import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";

const HERO_IMG = "/images/poumon-shop-hero.jpg";
const FALLBACK_LOGO = "/images/poumon-logo.jpg";

export default function WelcomeSplash({
  isOpen,
  onEnter,
  storeName = "পৌমন মিনি মল"
}) {
  const [imgSrc, setImgSrc] = useState(HERO_IMG);

  // Lock background scroll while Welcome Splash is open
  useEffect(() => {
    if (!isOpen) return;
    const prevHtml = document.documentElement.style.overflow;
    const prevBody = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [isOpen]);

  const handleClose = () => {
    try {
      localStorage.removeItem("poumon_skip_welcome");
    } catch {
      // ignore
    }
    onEnter();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="ws-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Full-bleed edited storefront photo with smooth Ken-Burns zoom */}
          <div className="ws-bg-wrap">
            <motion.img
              src={imgSrc}
              alt=""
              className="ws-bg-img"
              onError={() => setImgSrc(FALLBACK_LOGO)}
              initial={{ scale: 1.02 }}
              animate={{ scale: 1.12 }}
              transition={{ duration: 12, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
            />
            <div className="ws-bg-scrim" />
            <div className="ws-gold-sheen" />
          </div>

          {/* Floating warm golden ambient motes */}
          <div className="ws-motes" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>

          {/* Center-bottom editorial welcome card */}
          <motion.div
            className="ws-content"
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, type: "spring", stiffness: 260, damping: 26 }}
          >
            <motion.div
              className="ws-crest-ring"
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.25, type: "spring", stiffness: 280, damping: 20 }}
            >
              <img src="/images/poumon-logo-circle.png" alt={storeName} />
            </motion.div>

            <span className="ws-eyebrow">স্বাগতম • Welcome to</span>
            <h1 className="ws-title">{storeName}</h1>
            <p className="ws-sub">
              Cakes · Fried Food · Momo · Grocery · Stationery
            </p>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              className="ws-enter-btn"
              onClick={handleClose}
            >
              <span>Enter Store</span>
              <ArrowRight size={17} strokeWidth={2.5} />
            </motion.button>

            <div className="ws-credit">
              <span className="ws-credit-line" />
              <p>
                Made by <strong>Aniketh Dey</strong>
              </p>
              <small>deyaniketh320@gmail.com • Smart Billing &amp; Poumon AI</small>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
