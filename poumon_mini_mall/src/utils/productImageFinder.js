// Smart product photo lookup & client-side image helper
// Uses Open Food Facts (free, CORS-friendly retail product database) instead of
// scraping Google Images HTML directly (which browsers block via CORS).
// Falls back cleanly to curated local store photos and department defaults.

const LOCAL_IMAGE_KEYWORDS = [
  { img: "/images/milk.jpg", keys: ["milk", "doodh", "amul taaza", "amul gold", "paneer", "panner", "paner", "ponir", "chhena", "chena", "curd", "dahi", "doi", "yogurt", "lassi", "toned", "dairy", "cream", "malai"] },
  { img: "/images/butter.jpg", keys: ["butter", "buter", "makhhan", "makhan", "cheese", "cheez", "ghee", "margarine", "spread"] },
  { img: "/images/eggs.jpg", keys: ["egg", "egs", "anda", "dim", "brown egg", "white egg"] },
  { img: "/images/bread.jpg", keys: ["bread", "bred", "bun", "pav", "toast", "rusk", "roti", "bakery", "loaf", "harvest gold"] },
  { img: "/images/atta.jpg", keys: ["atta", "ata", "flour", "maida", "moida", "suji", "besan", "aashirvaad", "ashirvad", "chakki", "wheat", "rice", "chal", "dal", "sugar", "chini", "salt", "noon", "poha"] },
  { img: "/images/oil.jpg", keys: ["oil", "tel", "fortune", "saffola", "mustard", "refined", "sunflower", "olive", "vanaspati"] },
  { img: "/images/apple.jpg", keys: ["apple", "apel", "shimla", "fruit"] },
  { img: "/images/banana.jpg", keys: ["banana", "kela", "kola", "plantain"] },
  { img: "/images/avocado.jpg", keys: ["avocado", "mango", "aam", "kiwi", "guava", "pear", "lime", "lemon", "lebu", "aloe", "gel"] },
  { img: "/images/spinach.jpg", keys: ["spinach", "palak", "shaak", "veg", "vegetable", "sabji", "coriander", "mint", "dhaniya", "green", "cabbage", "lettuce", "broccoli", "beans", "onion", "peyaj", "potato", "alu", "tomato"] },
  { img: "/images/almonds.jpg", keys: ["almond", "badam", "cashew", "kaju", "walnut", "pistachio", "pista", "raisin", "kishmish", "dry fruit", "nuts", "happilo", "roasted", "dates", "khejur"] },
  { img: "/images/chips.jpg", keys: ["chip", "lays", "lay's", "kurkure", "bingo", "wafer", "masala", "salted", "bhujia", "namkeen", "mixture", "snack", "chanachur"] },
  { img: "/images/nachos.jpg", keys: ["nacho", "dorito", "taco", "tortilla", "cornito", "cheese puff"] },
  { img: "/images/popcorn.jpg", keys: ["popcorn", "act ii", "corn", "makha", "puff"] },
  { img: "/images/fries.jpg", keys: ["fries", "french fry", "frozen", "nugget", "patty", "mccain", "samosa", "burger", "pizza"] },
  { img: "/images/noodles.jpg", keys: ["noodle", "noodel", "maggi", "magi", "yippee", "pasta", "macaroni", "ramen", "chowmein", "vermicelli", "sewai", "soup"] },
  { img: "/images/cookies.jpg", keys: ["cookie", "cooky", "biscuit", "biscut", "biskut", "hide & seek", "oreo", "parle", "britannia", "bourbon", "good day", "marie", "cracker", "cake", "plum", "wafer", "rusk"] },
  { img: "/images/chocolate.jpg", keys: ["chocolate", "chocalate", "choclate", "choco", "cadbury", "dairy milk", "ferrero", "kitkat", "perk", "munch", "5 star", "snickers", "candy", "toffee", "sweet", "gift pack", "festive", "cocoa", "nutella"] },
  { img: "/images/coffee.jpg", keys: ["coffee", "cofee", "nescafe", "bru", "tea", "chai", "cha", "tata tea", "red label", "taj mahal", "green tea", "bournvita", "horlicks", "complan"] },
  { img: "/images/cola.jpg", keys: ["cola", "coke", "coca", "pepsi", "thums up", "sprite", "fanta", "mirinda", "soda", "soft drink", "limca", "mountain dew", "cold drink"] },
  { img: "/images/juice.jpg", keys: ["juice", "juic", "real", "tropicana", "frooti", "maaza", "slice", "mango drink", "paper boat", "orange", "apple juice", "drink", "sharbat", "squash"] },
  { img: "/images/energy.jpg", keys: ["energy", "red bull", "monster", "sting", "gatorade", "electral", "ors", "earbud", "boat", "headphone", "charger", "cable", "battery"] },
  { img: "/images/water.jpg", keys: ["water", "jol", "pani", "bisleri", "kinley", "aquafina", "mineral", "sparkling", "power bank", "bottle", "face wash", "shampoo", "soap", "detergent", "surf", "harpic", "colgate", "paste", "cleaner"] }
];

const SPELLING_FIXES = [
  [/\bpanner\b|\bpaner\b/gi, "paneer"],
  [/\bchocalate\b|\bchoclate\b/gi, "chocolate"],
  [/\bbiscut\b|\bbiskut\b/gi, "biscuit"],
  [/\bcofee\b/gi, "coffee"],
  [/\bmagi\b/gi, "maggi"],
  [/\bnoodel\b/gi, "noodles"],
  [/\bbuter\b/gi, "butter"],
  [/\bapel\b/gi, "apple"],
  [/\bjuic\b/gi, "juice"]
];

function normalizeQuery(text = "") {
  let out = String(text || "").trim();
  for (const [rx, rep] of SPELLING_FIXES) {
    out = out.replace(rx, rep);
  }
  return out;
}

function getCategoryFallback(group, categories = []) {
  const cat = Array.isArray(categories) ? categories.find((c) => c.id === group) : null;
  if (cat && Array.isArray(cat.images) && cat.images[0]) {
    return cat.images[0];
  }
  return "/images/chips.jpg";
}

export function matchLocalProductImage(name = "", group = "", categories = []) {
  const q = String(name || "").trim().toLowerCase();
  if (q) {
    for (const entry of LOCAL_IMAGE_KEYWORDS) {
      if (entry.keys.some((k) => q.includes(k))) {
        return { url: entry.img, source: "local", label: "Matched" };
      }
    }
  }
  return {
    url: getCategoryFallback(group, categories),
    source: "category",
    label: "Dept"
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickBestOffImage(product) {
  if (!product) return "";
  return (
    product.image_front_small_url ||
    product.image_front_url ||
    product.image_small_url ||
    product.image_url ||
    ""
  );
}

export function generateSmartSkuFromName(name = "") {
  const clean = normalizeQuery(name).replace(/[^a-zA-Z0-9\s]/g, " ").trim();
  if (!clean) return "";
  const words = clean.split(/\s+/).filter(Boolean);
  const prefix = (words[0] || "ITM").slice(0, 3).toUpperCase().padEnd(3, "X");
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) % 900;
  }
  const num = String(100 + hash);
  return `PM-${prefix}-${num}`;
}

export async function lookupProductByBarcode(barcode = "") {
  const digits = String(barcode || "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  const data = await fetchJsonWithTimeout(
    `https://world.openfoodfacts.org/api/v0/product/${digits}.json`,
    3500
  );
  const p = data?.status === 1 ? data.product : null;
  if (!p) return null;
  const rawName = String(p.product_name || p.generic_name || "").trim();
  if (!rawName) return null;
  return {
    name: rawName,
    unit: String(p.quantity || "").trim(),
    image: pickBestOffImage(p)
  };
}

export async function lookupBarcodeFromWeb(name = "") {
  const cleanName = normalizeQuery(name);
  if (cleanName.length < 3) return "";
  const searchUrl =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(cleanName)}` +
    `&search_simple=1&action=process&json=1&page_size=3&fields=code,product_name`;
  const data = await fetchJsonWithTimeout(searchUrl, 3200);
  const products = Array.isArray(data?.products) ? data.products : [];
  const hit = products.find((p) => p?.code && String(p.code).replace(/\D/g, "").length >= 8);
  if (hit?.code) return String(hit.code).trim();
  return generateSmartSkuFromName(cleanName);
}

/**
 * Finds up to `limit` (default 5) unique best product photos based on:
 * 1) Barcode (EAN-8 / EAN-13 / UPC) on Open Food Facts
 * 2) Product Name on Open Food Facts live retail catalog
 * 3) Wikimedia Commons fallback
 * 4) Smart local store photo & department default
 */
export async function fetchAutoProductImageCandidates(
  name = "",
  sku = "",
  group = "",
  categories = [],
  limit = 5
) {
  const cleanName = normalizeQuery(name);
  const digits = String(sku || "").replace(/\D/g, "");
  const candidates = [];
  const seen = new Set();

  const pushCand = (url, source, label) => {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl || seen.has(cleanUrl)) return;
    seen.add(cleanUrl);
    candidates.push({ url: cleanUrl, source, label });
  };

  // 1. Exact barcode lookup (EAN-8 / EAN-13 / UPC)
  if (digits.length >= 8) {
    const data = await fetchJsonWithTimeout(
      `https://world.openfoodfacts.org/api/v0/product/${digits}.json`,
      3500
    );
    const p = data?.status === 1 ? data.product : null;
    if (p) {
      pushCand(pickBestOffImage(p), "openfoodfacts", "Barcode");
      if (p.image_url) pushCand(p.image_url, "openfoodfacts", "Barcode");
    }
  }

  // 2. Name search on Open Food Facts live retail catalog
  if (cleanName.length >= 2 && candidates.length < limit) {
    const searchUrl =
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(cleanName)}` +
      `&search_simple=1&action=process&json=1&page_size=10&fields=product_name,image_front_small_url,image_front_url,image_small_url,image_url`;
    const data = await fetchJsonWithTimeout(searchUrl, 4000);
    const products = Array.isArray(data?.products) ? data.products : [];
    for (const p of products) {
      if (candidates.length >= limit) break;
      const img = pickBestOffImage(p);
      if (img) pushCand(img, "openfoodfacts", "Web Auto");
    }
  }

  // 3. Fallback live web photos via Wikimedia / Wikipedia search (CORS-friendly)
  if (cleanName.length >= 2 && candidates.length < limit) {
    const wikiUrl =
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(cleanName)}` +
      `&gsrlimit=6&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json&origin=*`;
    const wikiData = await fetchJsonWithTimeout(wikiUrl, 3800);
    const pages = wikiData?.query?.pages ? Object.values(wikiData.query.pages) : [];
    for (const pg of pages) {
      if (candidates.length >= limit) break;
      if (pg?.thumbnail?.source) {
        pushCand(pg.thumbnail.source, "wikimedia", "Web Auto");
      }
    }
  }

  // 4. Smart local store photo fallback (instant, offline-safe, typo-tolerant)
  const localBest = matchLocalProductImage(cleanName, group, categories);
  pushCand(localBest.url, localBest.source, localBest.label);

  // Fill remaining slots up to `limit` with related local keyword matches if still < 5
  if (candidates.length < limit && cleanName.length >= 2) {
    const tokens = cleanName.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
    for (const entry of LOCAL_IMAGE_KEYWORDS) {
      if (candidates.length >= limit) break;
      if (tokens.some((tok) => entry.keys.some((k) => k.includes(tok) || tok.includes(k)))) {
        pushCand(entry.img, "local", "Matched");
      }
    }
  }

  const trimmed = candidates.slice(0, limit);
  return {
    best: trimmed[0] || localBest,
    candidates: trimmed
  };
}

export async function fetchAutoProductImage(name = "", sku = "", group = "", categories = []) {
  const { best } = await fetchAutoProductImageCandidates(name, sku, group, categories, 5);
  return best;
}

/**
 * Resizes a user-selected image file to a compact JPEG DataURL so it saves
 * safely inside browser localStorage without hitting quota limits.
 */
export function resizeImageFileToDataUrl(file, maxSize = 320, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith("image/")) {
      reject(new Error("Please pick a valid image file."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image data."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxSize) * scale));
        const h = Math.max(1, Math.round((img.height || maxSize) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
