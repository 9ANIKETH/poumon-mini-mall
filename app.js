const CATEGORIES = [
  { name: "Dairy, Bread & Eggs", image: "images/milk.jpg" },
  { name: "Fruits & Vegetables", image: "images/avocado.jpg" },
  { name: "Snacks & Munchies", image: "images/chips.jpg" },
  { name: "Cold Drinks & Juices", image: "images/cola.jpg" },
  { name: "Instant & Frozen", image: "images/noodles.jpg" },
  { name: "Tea, Coffee & More", image: "images/coffee.jpg" },
  { name: "Bakery & Biscuits", image: "images/cookies.jpg" },
  { name: "Sweet Tooth", image: "images/chocolate.jpg" },
  { name: "Atta, Rice & Dal", image: "images/atta.jpg" },
  { name: "Masala & Oil", image: "images/oil.jpg" }
];

const PRODUCTS = [
  { id: 1, name: "Amul Taaza Toned Fresh Milk", unit: "500 ml", price: 27, mrp: 29, category: "Dairy, Bread & Eggs", image: "images/milk.jpg", eta: "8 MINS" },
  { id: 2, name: "Harvest Gold White Bread", unit: "400 g", price: 45, mrp: 50, category: "Dairy, Bread & Eggs", image: "images/bread.jpg", eta: "8 MINS" },
  { id: 3, name: "Farm Fresh Brown Eggs", unit: "6 pcs", price: 68, mrp: 75, category: "Dairy, Bread & Eggs", image: "images/eggs.jpg", eta: "8 MINS" },
  { id: 4, name: "Amul Salted Butter", unit: "100 g", price: 58, mrp: 60, category: "Dairy, Bread & Eggs", image: "images/butter.jpg", eta: "8 MINS" },

  { id: 5, name: "Fresh Hass Avocado", unit: "1 pc (180 g)", price: 99, mrp: 130, category: "Fruits & Vegetables", image: "images/avocado.jpg", eta: "8 MINS" },
  { id: 6, name: "Organic Bananas (Robusta)", unit: "500 g", price: 38, mrp: 45, category: "Fruits & Vegetables", image: "images/banana.jpg", eta: "8 MINS" },
  { id: 7, name: "Red Shimla Apples", unit: "4 pcs (500 g)", price: 129, mrp: 160, category: "Fruits & Vegetables", image: "images/apple.jpg", eta: "8 MINS" },
  { id: 8, name: "Fresh Baby Spinach", unit: "250 g", price: 29, mrp: 35, category: "Fruits & Vegetables", image: "images/spinach.jpg", eta: "8 MINS" },

  { id: 9, name: "Lay's India's Magic Masala", unit: "50 g", price: 20, mrp: 20, category: "Snacks & Munchies", image: "images/chips.jpg", eta: "8 MINS" },
  { id: 10, name: "Doritos Nacho Cheese", unit: "82.5 g", price: 45, mrp: 50, category: "Snacks & Munchies", image: "images/nachos.jpg", eta: "8 MINS" },
  { id: 11, name: "Act II Golden Sizzle Popcorn", unit: "90 g", price: 35, mrp: 40, category: "Snacks & Munchies", image: "images/popcorn.jpg", eta: "8 MINS" },
  { id: 12, name: "Roasted & Salted Almonds", unit: "100 g", price: 149, mrp: 185, category: "Snacks & Munchies", image: "images/almonds.jpg", eta: "8 MINS" },

  { id: 13, name: "Coca-Cola Zero Sugar Can", unit: "300 ml", price: 40, mrp: 40, category: "Cold Drinks & Juices", image: "images/cola.jpg", eta: "8 MINS" },
  { id: 14, name: "Real Activ 100% Orange Juice", unit: "1 L", price: 125, mrp: 145, category: "Cold Drinks & Juices", image: "images/juice.jpg", eta: "8 MINS" },
  { id: 15, name: "Red Bull Energy Drink", unit: "250 ml", price: 125, mrp: 125, category: "Cold Drinks & Juices", image: "images/energy.jpg", eta: "8 MINS" },
  { id: 16, name: "Bisleri Mineral Water", unit: "1 L", price: 20, mrp: 20, category: "Cold Drinks & Juices", image: "images/water.jpg", eta: "8 MINS" },

  { id: 17, name: "Maggi 2-Minute Masala Noodles", unit: "280 g (4 pack)", price: 56, mrp: 60, category: "Instant & Frozen", image: "images/noodles.jpg", eta: "8 MINS" },
  { id: 18, name: "McCain French Fries", unit: "420 g", price: 115, mrp: 135, category: "Instant & Frozen", image: "images/fries.jpg", eta: "8 MINS" },

  { id: 19, name: "Nescafe Classic Instant Coffee", unit: "45 g", price: 165, mrp: 180, category: "Tea, Coffee & More", image: "images/coffee.jpg", eta: "8 MINS" },
  { id: 20, name: "Hide & Seek Chocolate Chip", unit: "120 g", price: 30, mrp: 35, category: "Bakery & Biscuits", image: "images/cookies.jpg", eta: "8 MINS" },
  { id: 21, name: "Cadbury Dairy Milk Silk", unit: "60 g", price: 80, mrp: 85, category: "Sweet Tooth", image: "images/chocolate.jpg", eta: "8 MINS" },
  { id: 22, name: "Aashirvaad Shudh Chakki Atta", unit: "5 kg", price: 245, mrp: 280, category: "Atta, Rice & Dal", image: "images/atta.jpg", eta: "8 MINS" },
  { id: 23, name: "Fortune Sunlite Refined Oil", unit: "1 L", price: 138, mrp: 165, category: "Masala & Oil", image: "images/oil.jpg", eta: "8 MINS" }
];

const state = {
  cart: JSON.parse(localStorage.getItem("blinkit_cart") || "{}"),
  selectedCategory: null,
  searchQuery: ""
};

// DOM Elements
const categoryGrid = document.getElementById("categoryGrid");
const productsContainer = document.getElementById("productsContainer");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const resetFilterBtn = document.getElementById("resetFilterBtn");
const filterBanner = document.getElementById("filterBanner");
const filterStatusText = document.getElementById("filterStatusText");
const clearFilterBannerBtn = document.getElementById("clearFilterBannerBtn");

const cartBtn = document.getElementById("cartBtn");
const cartBtnText = document.getElementById("cartBtnText");
const cartDrawer = document.getElementById("cartDrawer");
const cartBackdrop = document.getElementById("cartBackdrop");
const closeCartBtn = document.getElementById("closeCartBtn");
const cartBody = document.getElementById("cartBody");
const cartFooter = document.getElementById("cartFooter");
const billItemsTotal = document.getElementById("billItemsTotal");
const billDelivery = document.getElementById("billDelivery");
const billGrandTotal = document.getElementById("billGrandTotal");
const checkoutTotal = document.getElementById("checkoutTotal");
const checkoutBtn = document.getElementById("checkoutBtn");

const locationBtn = document.getElementById("locationBtn");
const locationModal = document.getElementById("locationModal");
const closeLocationBtn = document.getElementById("closeLocationBtn");
const currentAddress = document.getElementById("currentAddress");

const loginBtn = document.getElementById("loginBtn");
const loginModal = document.getElementById("loginModal");
const closeLoginBtn = document.getElementById("closeLoginBtn");
const loginForm = document.getElementById("loginForm");
const phoneInput = document.getElementById("phoneInput");

const shopNowBtn = document.getElementById("shopNowBtn");
const toast = document.getElementById("toast");
const mobileFloatingCart = document.getElementById("mobileFloatingCart");
const mfcCount = document.getElementById("mfcCount");
const mfcTotal = document.getElementById("mfcTotal");

let toastTimer = null;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2400);
}

function saveCart() {
  localStorage.setItem("blinkit_cart", JSON.stringify(state.cart));
}

function getCartTotals() {
  let count = 0;
  let itemsTotal = 0;
  for (const [id, qty] of Object.entries(state.cart)) {
    const product = PRODUCTS.find((p) => p.id === Number(id));
    if (product && qty > 0) {
      count += qty;
      itemsTotal += product.price * qty;
    }
  }
  const delivery = itemsTotal === 0 || itemsTotal >= 199 ? 0 : 25;
  const handling = itemsTotal === 0 ? 0 : 2;
  const grandTotal = itemsTotal + delivery + handling;
  return { count, itemsTotal, delivery, handling, grandTotal };
}

function updateCartQuantity(productId, delta) {
  const current = state.cart[productId] || 0;
  const next = current + delta;
  if (next <= 0) {
    delete state.cart[productId];
  } else {
    state.cart[productId] = next;
  }
  saveCart();
  renderProducts();
  renderCart();
}

function renderCategories() {
  categoryGrid.innerHTML = CATEGORIES.map((cat) => {
    const isActive = state.selectedCategory === cat.name;
    return `
      <button type="button" class="category-card ${isActive ? "active" : ""}" data-category="${cat.name}">
        <img class="category-img" src="${cat.image}" alt="${cat.name}" loading="lazy" />
        <span class="category-name">${cat.name}</span>
      </button>
    `;
  }).join("");
}

function renderProductCard(product) {
  const qty = state.cart[product.id] || 0;
  const discount = product.mrp > product.price
    ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
    : 0;

  return `
    <article class="product-card">
      ${discount > 0 ? `<span class="discount-badge">${discount}% OFF</span>` : ""}
      <div class="product-thumb">
        <img src="${product.image}" alt="${product.name}" loading="lazy" />
      </div>
      <div>
        <span class="eta-chip">⚡ ${product.eta}</span>
        <h3 class="product-title">${product.name}</h3>
        <p class="product-unit">${product.unit}</p>
        <div class="product-bottom">
          <div class="price-wrap">
            <span class="price-now">₹${product.price}</span>
            ${product.mrp > product.price ? `<span class="price-mrp">₹${product.mrp}</span>` : ""}
          </div>
          ${qty === 0
            ? `<button type="button" class="add-btn" data-action="add" data-id="${product.id}">ADD</button>`
            : `<div class="qty-stepper">
                <button type="button" data-action="dec" data-id="${product.id}" aria-label="Decrease quantity">−</button>
                <span>${qty}</span>
                <button type="button" data-action="inc" data-id="${product.id}" aria-label="Increase quantity">+</button>
              </div>`
          }
        </div>
      </div>
    </article>
  `;
}

function renderProducts() {
  const query = state.searchQuery.trim().toLowerCase();
  const hasFilter = Boolean(state.selectedCategory || query);

  resetFilterBtn.hidden = !state.selectedCategory;
  filterBanner.hidden = !hasFilter;

  if (hasFilter) {
    const parts = [];
    if (state.selectedCategory) parts.push(`Category: ${state.selectedCategory}`);
    if (query) parts.push(`Search: "${state.searchQuery.trim()}"`);
    filterStatusText.textContent = `Showing results for ${parts.join(" • ")}`;
  }

  const filtered = PRODUCTS.filter((p) => {
    const matchCategory = !state.selectedCategory || p.category === state.selectedCategory;
    const matchQuery = !query || p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query);
    return matchCategory && matchQuery;
  });

  if (filtered.length === 0) {
    productsContainer.innerHTML = `
      <div class="empty-state">
        <h3>No products found</h3>
        <p>Try searching for milk, bread, chips, or clear your filter.</p>
      </div>
    `;
    return;
  }

  if (hasFilter) {
    productsContainer.innerHTML = `
      <div class="category-group">
        <div class="product-grid">
          ${filtered.map(renderProductCard).join("")}
        </div>
      </div>
    `;
    return;
  }

  // Group by category when showing all
  const groups = CATEGORIES.map((cat) => {
    const items = filtered.filter((p) => p.category === cat.name);
    if (items.length === 0) return "";
    return `
      <div class="category-group">
        <h2 class="category-group-title">${cat.name}</h2>
        <div class="product-grid">
          ${items.map(renderProductCard).join("")}
        </div>
      </div>
    `;
  }).join("");

  productsContainer.innerHTML = groups;
}

function renderCart() {
  const { count, itemsTotal, delivery, grandTotal } = getCartTotals();

  if (count === 0) {
    cartBtnText.textContent = "My Cart";
    cartFooter.hidden = true;
    mobileFloatingCart.hidden = true;
    cartBody.innerHTML = `
      <div class="cart-empty">
        <div class="cart-empty-icon">🛒</div>
        <h4>Your cart is empty</h4>
        <p>Add items to get them delivered in 8 minutes.</p>
      </div>
    `;
    return;
  }

  cartBtnText.textContent = `${count} ${count === 1 ? "item" : "items"} • ₹${grandTotal}`;
  cartFooter.hidden = false;
  mobileFloatingCart.hidden = false;
  mfcCount.textContent = `${count} ${count === 1 ? "item" : "items"}`;
  mfcTotal.textContent = `₹${grandTotal}`;

  const itemsHtml = Object.entries(state.cart)
    .map(([id, qty]) => {
      const product = PRODUCTS.find((p) => p.id === Number(id));
      if (!product || qty <= 0) return "";
      return `
        <div class="cart-item">
          <div class="cart-item-left">
            <img class="cart-item-img" src="${product.image}" alt="${product.name}" />
            <div class="cart-item-info">
              <h4>${product.name}</h4>
              <span>${product.unit}</span>
              <div class="cart-item-price">₹${product.price * qty}</div>
            </div>
          </div>
          <div class="qty-stepper">
            <button type="button" data-action="dec" data-id="${product.id}">−</button>
            <span>${qty}</span>
            <button type="button" data-action="inc" data-id="${product.id}">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  cartBody.innerHTML = `
    <div class="cart-eta-banner">
      <span>⚡</span>
      <span>Delivery in 8 minutes • ${count} ${count === 1 ? "item" : "items"}</span>
    </div>
    <div class="cart-items-card">${itemsHtml}</div>
  `;

  billItemsTotal.textContent = `₹${itemsTotal}`;
  billDelivery.textContent = delivery === 0 ? "FREE" : `₹${delivery}`;
  billGrandTotal.textContent = `₹${grandTotal}`;
  checkoutTotal.textContent = `₹${grandTotal}`;
}

function openCart() {
  cartBackdrop.hidden = false;
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
}

function closeCart() {
  cartBackdrop.hidden = true;
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
}

// Event Listeners
categoryGrid.addEventListener("click", (e) => {
  const card = e.target.closest(".category-card");
  if (!card) return;
  const cat = card.dataset.category;
  state.selectedCategory = state.selectedCategory === cat ? null : cat;
  renderCategories();
  renderProducts();
});

document.querySelectorAll(".promo-card").forEach((card) => {
  card.addEventListener("click", () => {
    state.selectedCategory = card.dataset.category;
    renderCategories();
    renderProducts();
    productsContainer.scrollIntoView({ behavior: "smooth" });
  });
});

productsContainer.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;
  if (action === "add" || action === "inc") updateCartQuantity(id, 1);
  if (action === "dec") updateCartQuantity(id, -1);
});

cartBody.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;
  if (action === "inc") updateCartQuantity(id, 1);
  if (action === "dec") updateCartQuantity(id, -1);
});

searchInput.addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  clearSearchBtn.hidden = !state.searchQuery;
  renderProducts();
});

clearSearchBtn.addEventListener("click", () => {
  state.searchQuery = "";
  searchInput.value = "";
  clearSearchBtn.hidden = true;
  renderProducts();
});

function clearAllFilters() {
  state.selectedCategory = null;
  state.searchQuery = "";
  searchInput.value = "";
  clearSearchBtn.hidden = true;
  renderCategories();
  renderProducts();
}

resetFilterBtn.addEventListener("click", clearAllFilters);
clearFilterBannerBtn.addEventListener("click", clearAllFilters);

shopNowBtn.addEventListener("click", () => {
  productsContainer.scrollIntoView({ behavior: "smooth" });
});

cartBtn.addEventListener("click", openCart);
mobileFloatingCart.addEventListener("click", openCart);
closeCartBtn.addEventListener("click", closeCart);
cartBackdrop.addEventListener("click", closeCart);

document.querySelectorAll(".mbn-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mbn-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.dataset.nav;
    if (target === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (target === "categories") {
      categoryGrid.scrollIntoView({ behavior: "smooth" });
    } else if (target === "cart") {
      openCart();
    } else if (target === "account") {
      loginModal.hidden = false;
    }
  });
});

checkoutBtn.addEventListener("click", () => {
  const { grandTotal } = getCartTotals();
  state.cart = {};
  saveCart();
  renderProducts();
  renderCart();
  closeCart();
  showToast(`Order placed for ₹${grandTotal}! Arriving in 8 minutes ⚡`);
});

locationBtn.addEventListener("click", () => {
  locationModal.hidden = false;
});
closeLocationBtn.addEventListener("click", () => {
  locationModal.hidden = true;
});
locationModal.addEventListener("click", (e) => {
  if (e.target === locationModal) locationModal.hidden = true;
  const opt = e.target.closest(".address-option");
  if (opt) {
    currentAddress.textContent = opt.dataset.address;
    locationModal.hidden = true;
    showToast("Delivery location updated");
  }
});

loginBtn.addEventListener("click", () => {
  loginModal.hidden = false;
});
closeLoginBtn.addEventListener("click", () => {
  loginModal.hidden = true;
});
loginModal.addEventListener("click", (e) => {
  if (e.target === loginModal) loginModal.hidden = true;
});
loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const phone = phoneInput.value.trim();
  if (phone.length === 10) {
    loginModal.hidden = true;
    loginBtn.textContent = `+91 ${phone.slice(0, 2)}••••${phone.slice(-2)}`;
    showToast("Logged in successfully!");
  }
});

// Initial Render
renderCategories();
renderProducts();
renderCart();
