/**
 * NOVA STORE — Application Logic (Vanilla ES6+)
 * Manages dynamic catalog rendering, search/filter/sort, cart state,
 * INR price calculations, LocalStorage persistence, and accessible modals.
 *
 * Core required functions (exposed globally for clarity & DevTools inspection):
 *   addToCart(id)
 *   changeQuantity(id, delta)
 *   removeItem(id)
 *   renderCart()
 *   calculateTotals()
 *   saveCart()
 *   loadCart()
 */

"use strict";

/* --------------------------------------------------------------------------
   Constants & State
   -------------------------------------------------------------------------- */

const CART_STORAGE_KEY = "nova_store_cart";
const FREE_DELIVERY_THRESHOLD = 500;
const FLAT_DELIVERY_FEE = 40;
const FALLBACK_IMAGE = "assets/images/fallback.svg";

/** Cart object keyed by product ID -> integer quantity (e.g., { 1: 2, 11: 1 }) */
let cart = {};

/** Active UI filter state */
const viewState = {
  category: "All",
  searchQuery: "",
  sortBy: "default"
};

/** Stores the element that triggered the drawer or modal so focus returns smoothly */
let lastFocusedElement = null;
let currentOrderId = "";

/* --------------------------------------------------------------------------
   DOM References
   -------------------------------------------------------------------------- */

const dom = {
  header: document.getElementById("site-header"),
  navLinks: document.querySelectorAll(".nav-link"),
  navSearchForm: document.getElementById("nav-search-form"),
  navSearchInput: document.getElementById("nav-search-input"),
  navSearchClear: document.getElementById("nav-search-clear"),
  mobileMenuBtn: document.getElementById("mobile-menu-btn"),
  mobileNav: document.getElementById("mobile-nav"),
  mobileSearchForm: document.getElementById("mobile-search-form"),
  mobileSearchInput: document.getElementById("mobile-search-input"),
  mobileCartBtn: document.getElementById("mobile-cart-btn"),
  mobileCartCount: document.getElementById("mobile-cart-count"),
  cartToggleBtn: document.getElementById("cart-toggle-btn"),
  cartBadge: document.getElementById("cart-badge"),
  footerCartBtn: document.getElementById("footer-cart-btn"),

  heroProductCount: document.getElementById("hero-product-count"),
  heroImage: document.getElementById("hero-image"),
  categoriesGrid: document.getElementById("categories-grid"),
  filterPills: document.getElementById("filter-pills"),
  catalogSearchInput: document.getElementById("catalog-search-input"),
  sortSelect: document.getElementById("sort-select"),
  resultsSummary: document.getElementById("results-summary"),
  productGrid: document.getElementById("product-grid"),
  emptyCatalog: document.getElementById("empty-catalog"),
  emptyCatalogText: document.getElementById("empty-catalog-text"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),

  cartBackdrop: document.getElementById("cart-backdrop"),
  cartDrawer: document.getElementById("cart-drawer"),
  cartCloseBtn: document.getElementById("cart-close-btn"),
  cartItemCountText: document.getElementById("cart-item-count-text"),
  deliveryProgress: document.getElementById("delivery-progress"),
  deliveryProgressText: document.getElementById("delivery-progress-text"),
  deliveryProgressFill: document.getElementById("delivery-progress-fill"),
  cartEmpty: document.getElementById("cart-empty"),
  continueShoppingBtn: document.getElementById("continue-shopping-btn"),
  cartTableWrap: document.getElementById("cart-table-wrap"),
  cartItemsBody: document.getElementById("cart-items-body"),
  cartSubtotal: document.getElementById("cart-subtotal"),
  cartDelivery: document.getElementById("cart-delivery"),
  cartGrandTotal: document.getElementById("cart-grand-total"),
  checkoutBtn: document.getElementById("checkout-btn"),
  clearCartBtn: document.getElementById("clear-cart-btn"),

  quickviewModal: document.getElementById("quickview-modal"),
  quickviewCloseBtn: document.getElementById("quickview-close-btn"),
  quickviewContent: document.getElementById("quickview-content"),

  checkoutModal: document.getElementById("checkout-modal"),
  checkoutCloseBtn: document.getElementById("checkout-close-btn"),
  checkoutCancelBtn: document.getElementById("checkout-cancel-btn"),
  checkoutFormView: document.getElementById("checkout-form-view"),
  checkoutOrderId: document.getElementById("checkout-order-id"),
  checkoutItemsBody: document.getElementById("checkout-items-body"),
  checkoutSubtotal: document.getElementById("checkout-subtotal"),
  checkoutDelivery: document.getElementById("checkout-delivery"),
  checkoutGrandTotal: document.getElementById("checkout-grand-total"),
  checkoutForm: document.getElementById("checkout-form"),
  customerName: document.getElementById("customer-name"),
  customerEmail: document.getElementById("customer-email"),
  customerAddress: document.getElementById("customer-address"),
  errorName: document.getElementById("error-name"),
  errorEmail: document.getElementById("error-email"),
  errorAddress: document.getElementById("error-address"),
  checkoutConfirmationView: document.getElementById("checkout-confirmation-view"),
  confirmLead: document.getElementById("confirm-lead"),
  confirmOrderId: document.getElementById("confirm-order-id"),
  confirmItemCount: document.getElementById("confirm-item-count"),
  confirmTotal: document.getElementById("confirm-total"),
  confirmCustomerRow: document.getElementById("confirm-customer-row"),
  confirmCustomer: document.getElementById("confirm-customer"),
  confirmDoneBtn: document.getElementById("confirm-done-btn"),

  toastRegion: document.getElementById("toast-region")
};

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

/**
 * Formats a numeric amount in Indian Rupees (INR).
 * @param {number} amount
 * @returns {string}
 */
function formatINR(amount) {
  const safeValue = Number.isFinite(amount) ? amount : 0;
  return safeValue.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR"
  });
}

/**
 * Looks up a product by its exact numeric product ID.
 * Never uses array index.
 * @param {number|string} id
 * @returns {object|undefined}
 */
function findProductById(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return undefined;
  }
  return products.find((item) => item.id === numericId);
}

/**
 * Escapes HTML special characters for safe template rendering.
 * @param {string} value
 * @returns {string}
 */
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return map[char];
  });
}

/**
 * Attaches a safe fallback image if a product/hero photo fails to load.
 * @param {HTMLImageElement} img
 */
function attachImageFallback(img) {
  if (!img) return;
  img.addEventListener(
    "error",
    () => {
      if (img.dataset.fallbackApplied === "true") return;
      img.dataset.fallbackApplied = "true";
      img.src = FALLBACK_IMAGE;
    },
    { once: true }
  );
}

/**
 * Returns the badge CSS modifier class based on badge label.
 * @param {string} badge
 * @returns {string}
 */
function getBadgeClass(badge) {
  const key = String(badge || "").trim().toLowerCase();
  if (key === "sale") return "badge-sale";
  if (key === "new") return "badge-new";
  if (key === "value") return "badge-value";
  if (key === "limited") return "badge-limited";
  return "";
}

/**
 * Returns unique categories derived directly from the products array.
 * @returns {string[]}
 */
function getCategories() {
  return Array.from(new Set(products.map((p) => p.category)));
}

/**
 * Generates a realistic demonstration order identifier.
 * @returns {string}
 */
function generateDemoOrderId() {
  const year = new Date().getFullYear();
  const suffix = Math.floor(10000 + Math.random() * 90000);
  return `NOVA-${year}-${suffix}`;
}

/**
 * Shows a subtle non-intrusive toast notification.
 * @param {string} message
 * @param {"success"|"neutral"} [variant="success"]
 */
function showToast(message, variant = "success") {
  if (!dom.toastRegion) return;

  const toast = document.createElement("div");
  toast.className = `toast ${variant === "neutral" ? "toast-neutral" : ""}`;
  toast.setAttribute("role", "status");

  const iconMarkup =
    variant === "success"
      ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>`
      : `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>`;

  toast.innerHTML = `<span class="toast-icon">${iconMarkup}</span><span>${escapeHTML(message)}</span>`;
  dom.toastRegion.appendChild(toast);

  // Keep maximum 3 visible toasts
  while (dom.toastRegion.children.length > 3) {
    dom.toastRegion.firstElementChild.remove();
  }

  window.setTimeout(() => {
    toast.classList.add("fade-out");
    window.setTimeout(() => toast.remove(), 240);
  }, 2600);
}

/* --------------------------------------------------------------------------
   LocalStorage Persistence (Required Functions)
   -------------------------------------------------------------------------- */

/**
 * Persists the current cart object safely to LocalStorage.
 */
function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (error) {
    // Handle storage quota or disabled storage silently without crashing UI
    console.warn("Unable to save cart to LocalStorage:", error);
  }
}

/**
 * Loads and sanitizes cart state from LocalStorage.
 * Discards invalid JSON, unknown product IDs, and non-positive/invalid quantities.
 * @returns {Record<string, number>}
 */
function loadCart() {
  const cleanCart = {};
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      cart = cleanCart;
      return cart;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      cart = cleanCart;
      return cart;
    }

    Object.keys(parsed).forEach((key) => {
      const product = findProductById(key);
      const quantity = Number(parsed[key]);
      if (product && Number.isInteger(quantity) && quantity > 0) {
        cleanCart[product.id] = quantity;
      }
    });
  } catch (error) {
    console.warn("Corrupted cart data in LocalStorage. Resetting cart.", error);
  }

  cart = cleanCart;
  return cart;
}

/* --------------------------------------------------------------------------
   Cart State & Price Calculations (Required Functions)
   -------------------------------------------------------------------------- */

/**
 * Calculates subtotal, delivery fee, grand total, and item count using reduce().
 * Delivery rules:
 *   - Empty cart (subtotal === 0): ₹0
 *   - Subtotal below ₹500: ₹40
 *   - Subtotal ₹500 or above: ₹0 (Free)
 * @returns {{ itemCount: number, subtotal: number, delivery: number, total: number }}
 */
function calculateTotals() {
  const entries = Object.keys(cart);

  const subtotal = entries.reduce((sum, id) => {
    const product = findProductById(id);
    const qty = Number(cart[id]);
    if (!product || !Number.isFinite(qty) || qty <= 0) {
      return sum;
    }
    return sum + product.price * qty;
  }, 0);

  const itemCount = entries.reduce((count, id) => {
    const product = findProductById(id);
    const qty = Number(cart[id]);
    if (!product || !Number.isFinite(qty) || qty <= 0) {
      return count;
    }
    return count + qty;
  }, 0);

  const delivery = subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD ? FLAT_DELIVERY_FEE : 0;
  const total = subtotal + delivery;

  return { itemCount, subtotal, delivery, total };
}

/**
 * Adds one unit of a product (by product ID) to the cart.
 * @param {number|string} id
 */
function addToCart(id) {
  const product = findProductById(id);
  if (!product) {
    console.warn("Attempted to add invalid product ID:", id);
    return;
  }

  cart[product.id] = (cart[product.id] || 0) + 1;
  saveCart();
  renderCart();
  renderProducts();
  pulseCartBadge();
  showToast(`Added ${product.name} to your cart.`);
}

/**
 * Adjusts quantity of a product in the cart by delta (+1 / -1).
 * Automatically removes the item when quantity reaches 0 or below.
 * @param {number|string} id
 * @param {number} delta
 */
function changeQuantity(id, delta) {
  const product = findProductById(id);
  const step = Number(delta);
  if (!product || !Number.isFinite(step)) {
    return;
  }

  const nextQty = (cart[product.id] || 0) + step;
  if (nextQty <= 0) {
    delete cart[product.id];
    showToast(`Removed ${product.name} from your cart.`, "neutral");
  } else {
    cart[product.id] = Math.floor(nextQty);
  }

  saveCart();
  renderCart();
  renderProducts();
}

/**
 * Manually removes an item completely from the cart by product ID.
 * @param {number|string} id
 */
function removeItem(id) {
  const product = findProductById(id);
  if (!product || !(product.id in cart)) {
    return;
  }

  delete cart[product.id];
  saveCart();
  renderCart();
  renderProducts();
  showToast(`Removed ${product.name} from your cart.`, "neutral");
}

/**
 * Empties all items from the cart.
 * @param {boolean} [silent=false]
 */
function clearCart(silent = false) {
  cart = {};
  saveCart();
  renderCart();
  renderProducts();
  if (!silent) {
    showToast("Your cart has been cleared.", "neutral");
  }
}

/**
 * Briefly animates the cart badge to confirm item addition.
 */
function pulseCartBadge() {
  if (!dom.cartBadge) return;
  dom.cartBadge.classList.remove("bump");
  // Trigger reflow to restart keyframe cleanly
  void dom.cartBadge.offsetWidth;
  dom.cartBadge.classList.add("bump");
}

/* --------------------------------------------------------------------------
   Rendering: Categories, Filter Pills & Product Grid
   -------------------------------------------------------------------------- */

function renderCategories() {
  const categories = getCategories();

  dom.categoriesGrid.innerHTML = categories
    .map((category) => {
      const items = products.filter((p) => p.category === category);
      const previewImage = items[0]?.image || FALLBACK_IMAGE;
      const countLabel = items.length === 1 ? "1 item" : `${items.length} items`;
      const isActive = viewState.category === category;

      return `
        <button
          type="button"
          class="category-card ${isActive ? "active" : ""}"
          data-category="${escapeHTML(category)}"
          aria-pressed="${isActive}"
        >
          <div class="category-thumb">
            <img src="${escapeHTML(previewImage)}" alt="${escapeHTML(category)} collection" loading="lazy" />
          </div>
          <div class="category-meta">
            <h3>${escapeHTML(category)}</h3>
            <span>${countLabel}</span>
          </div>
        </button>
      `;
    })
    .join("");

  dom.categoriesGrid.querySelectorAll("img").forEach(attachImageFallback);
}

function renderFilterPills() {
  const categories = ["All", ...getCategories()];

  dom.filterPills.innerHTML = categories
    .map((category) => {
      const isActive = viewState.category === category;
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isActive}"
          class="filter-pill ${isActive ? "active" : ""}"
          data-category="${escapeHTML(category)}"
        >
          ${escapeHTML(category)}
        </button>
      `;
    })
    .join("");
}

/**
 * Derives the filtered and sorted product list from the original products array
 * without mutating it.
 * @returns {object[]}
 */
function getFilteredProducts() {
  const query = viewState.searchQuery.trim().toLowerCase();

  let list = products.filter((product) => {
    const matchesCategory = viewState.category === "All" || product.category === viewState.category;
    const matchesQuery =
      !query ||
      product.name.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  if (viewState.sortBy === "price-asc") {
    list = [...list].sort((a, b) => a.price - b.price);
  } else if (viewState.sortBy === "price-desc") {
    list = [...list].sort((a, b) => b.price - a.price);
  } else if (viewState.sortBy === "rating-desc") {
    list = [...list].sort((a, b) => b.rating - a.rating);
  } else if (viewState.sortBy === "name-asc") {
    list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  }

  return list;
}

function renderProducts() {
  const filtered = getFilteredProducts();
  const totalCount = products.length;

  dom.resultsSummary.textContent =
    filtered.length === totalCount
      ? `Showing all ${totalCount} products`
      : `Showing ${filtered.length} of ${totalCount} products`;

  if (filtered.length === 0) {
    dom.productGrid.innerHTML = "";
    dom.productGrid.hidden = true;
    dom.emptyCatalog.hidden = false;

    const queryText = viewState.searchQuery.trim();
    dom.emptyCatalogText.textContent = queryText
      ? `No products matched "${queryText}"${viewState.category !== "All" ? ` in ${viewState.category}` : ""}.`
      : `No products are available in the ${viewState.category} category right now.`;
    return;
  }

  dom.productGrid.hidden = false;
  dom.emptyCatalog.hidden = true;

  dom.productGrid.innerHTML = filtered
    .map((product) => {
      const qtyInCart = cart[product.id] || 0;
      const badgeMarkup = product.badge
        ? `<span class="product-badge ${getBadgeClass(product.badge)}">${escapeHTML(product.badge)}</span>`
        : "";
      const buttonLabel = qtyInCart > 0 ? `Add More (${qtyInCart})` : "Add to Cart";

      return `
        <article class="product-card" data-product-id="${product.id}">
          <div class="product-media">
            <button
              type="button"
              class="product-media-btn"
              data-action="quickview"
              data-product-id="${product.id}"
              aria-label="View details for ${escapeHTML(product.name)}"
            >
              <img
                class="product-image"
                src="${escapeHTML(product.image)}"
                alt="${escapeHTML(product.name)}"
                loading="lazy"
              />
            </button>
            ${badgeMarkup}
          </div>

          <div class="product-body">
            <div class="product-meta-row">
              <span class="product-category">${escapeHTML(product.category)}</span>
              <span class="product-rating" aria-label="Rated ${product.rating} out of 5">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                  <path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3 6.1 20.4l1.2-6.5-4.8-4.6 6.6-.9L12 2.4z" />
                </svg>
                ${product.rating.toFixed(1)}
              </span>
            </div>

            <h3 class="product-title">
              <button
                type="button"
                class="product-title-btn"
                data-action="quickview"
                data-product-id="${product.id}"
              >
                ${escapeHTML(product.name)}
              </button>
            </h3>

            <p class="product-desc">${escapeHTML(product.description)}</p>

            <div class="product-footer">
              <span class="product-price">${formatINR(product.price)}</span>
              <button
                type="button"
                class="add-to-cart-btn ${qtyInCart > 0 ? "in-cart" : ""}"
                data-action="add-to-cart"
                data-product-id="${product.id}"
                aria-label="Add ${escapeHTML(product.name)} to cart"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>${buttonLabel}</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  dom.productGrid.querySelectorAll("img").forEach(attachImageFallback);
}

/* --------------------------------------------------------------------------
   Rendering: Shopping Cart (Required Function)
   -------------------------------------------------------------------------- */

function renderCart() {
  const { itemCount, subtotal, delivery, total } = calculateTotals();
  const validEntries = Object.keys(cart)
    .map((id) => ({ product: findProductById(id), quantity: cart[id] }))
    .filter((entry) => entry.product && Number.isInteger(entry.quantity) && entry.quantity > 0);

  // Update header & mobile badges
  dom.cartBadge.textContent = String(itemCount);
  dom.cartBadge.classList.toggle("has-items", itemCount > 0);
  dom.cartToggleBtn.setAttribute(
    "aria-label",
    `Open shopping cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}`
  );
  dom.mobileCartCount.textContent = `(${itemCount})`;
  dom.cartItemCountText.textContent = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;

  // Free delivery progress bar
  if (subtotal === 0) {
    dom.deliveryProgress.hidden = true;
  } else {
    dom.deliveryProgress.hidden = false;
    if (subtotal < FREE_DELIVERY_THRESHOLD) {
      const remaining = FREE_DELIVERY_THRESHOLD - subtotal;
      const pct = Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100));
      dom.deliveryProgress.classList.remove("unlocked");
      dom.deliveryProgressText.textContent = `Add ${formatINR(remaining)} more to unlock free delivery.`;
      dom.deliveryProgressFill.style.width = `${pct}%`;
    } else {
      dom.deliveryProgress.classList.add("unlocked");
      dom.deliveryProgressText.textContent = "Free delivery unlocked for this order.";
      dom.deliveryProgressFill.style.width = "100%";
    }
  }

  // Empty vs populated cart table
  if (validEntries.length === 0) {
    dom.cartEmpty.hidden = false;
    dom.cartTableWrap.hidden = true;
    dom.cartItemsBody.innerHTML = "";
    dom.checkoutBtn.disabled = true;
    dom.clearCartBtn.hidden = true;
  } else {
    dom.cartEmpty.hidden = true;
    dom.cartTableWrap.hidden = false;
    dom.checkoutBtn.disabled = false;
    dom.clearCartBtn.hidden = false;

    dom.cartItemsBody.innerHTML = validEntries
      .map(({ product, quantity }) => {
        const lineTotal = product.price * quantity;
        return `
          <tr data-product-id="${product.id}">
            <td>
              <div class="cart-item-info">
                <img
                  class="cart-item-thumb"
                  src="${escapeHTML(product.image)}"
                  alt="${escapeHTML(product.name)}"
                />
                <div class="cart-item-meta">
                  <p class="cart-item-name">${escapeHTML(product.name)}</p>
                  <p class="cart-item-unit">${formatINR(product.price)} each</p>
                </div>
              </div>
            </td>
            <td class="qty-cell">
              <div class="qty-control" role="group" aria-label="Quantity for ${escapeHTML(product.name)}">
                <button
                  type="button"
                  class="qty-btn"
                  data-action="decrease"
                  data-product-id="${product.id}"
                  aria-label="Decrease quantity of ${escapeHTML(product.name)}"
                >&minus;</button>
                <span class="qty-value" aria-live="polite">${quantity}</span>
                <button
                  type="button"
                  class="qty-btn"
                  data-action="increase"
                  data-product-id="${product.id}"
                  aria-label="Increase quantity of ${escapeHTML(product.name)}"
                >+</button>
              </div>
            </td>
            <td class="cart-line-cell">
              <span class="cart-line-total">${formatINR(lineTotal)}</span>
              <button
                type="button"
                class="remove-item-btn"
                data-action="remove"
                data-product-id="${product.id}"
                aria-label="Remove ${escapeHTML(product.name)} from cart"
              >Remove</button>
            </td>
          </tr>
        `;
      })
      .join("");

    dom.cartItemsBody.querySelectorAll("img").forEach(attachImageFallback);
  }

  // Order summary amounts
  dom.cartSubtotal.textContent = formatINR(subtotal);
  if (subtotal >= FREE_DELIVERY_THRESHOLD) {
    dom.cartDelivery.innerHTML = `<span class="free-badge">FREE</span> (${formatINR(0)})`;
  } else {
    dom.cartDelivery.textContent = formatINR(delivery);
  }
  dom.cartGrandTotal.textContent = formatINR(total);
}

/* --------------------------------------------------------------------------
   Drawer & Modal Management
   -------------------------------------------------------------------------- */

function openCartDrawer() {
  lastFocusedElement = document.activeElement;
  closeMobileMenu();
  dom.cartBackdrop.hidden = false;
  requestAnimationFrame(() => {
    dom.cartBackdrop.classList.add("open");
    dom.cartDrawer.classList.add("open");
  });
  dom.cartDrawer.setAttribute("aria-hidden", "false");
  dom.cartToggleBtn.setAttribute("aria-expanded", "true");
  document.body.classList.add("no-scroll");
  dom.cartCloseBtn.focus();
}

function closeCartDrawer() {
  if (!dom.cartDrawer.classList.contains("open")) return;
  dom.cartBackdrop.classList.remove("open");
  dom.cartDrawer.classList.remove("open");
  dom.cartDrawer.setAttribute("aria-hidden", "true");
  dom.cartToggleBtn.setAttribute("aria-expanded", "false");
  document.body.classList.remove("no-scroll");

  window.setTimeout(() => {
    if (!dom.cartDrawer.classList.contains("open")) {
      dom.cartBackdrop.hidden = true;
    }
  }, 280);

  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
  }
}

function openQuickView(id) {
  const product = findProductById(id);
  if (!product) return;

  lastFocusedElement = document.activeElement;
  const badgeMarkup = product.badge
    ? `<span class="product-badge ${getBadgeClass(product.badge)}">${escapeHTML(product.badge)}</span>`
    : "";

  dom.quickviewContent.innerHTML = `
    <div class="quickview-media">
      <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" />
      ${badgeMarkup}
    </div>
    <div class="quickview-details">
      <span class="product-category">${escapeHTML(product.category)}</span>
      <h2 id="quickview-title">${escapeHTML(product.name)}</h2>
      <div class="quickview-rating-row">
        <span class="product-rating">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
            <path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3 6.1 20.4l1.2-6.5-4.8-4.6 6.6-.9L12 2.4z" />
          </svg>
          ${product.rating.toFixed(1)} / 5.0
        </span>
        <span class="product-category">In Stock</span>
      </div>
      <p class="quickview-price">${formatINR(product.price)}</p>
      <p class="quickview-desc">${escapeHTML(product.description)}</p>
      <button
        type="button"
        class="btn btn-primary btn-lg btn-block"
        data-action="quickview-add"
        data-product-id="${product.id}"
      >
        Add to Cart &mdash; ${formatINR(product.price)}
      </button>
      <p class="quickview-note">
        ${product.price >= FREE_DELIVERY_THRESHOLD ? "Qualifies for free delivery on its own." : `Add ${formatINR(FREE_DELIVERY_THRESHOLD - product.price)} more in cart for free delivery.`}
      </p>
    </div>
  `;

  dom.quickviewContent.querySelectorAll("img").forEach(attachImageFallback);
  if (typeof dom.quickviewModal.showModal === "function") {
    dom.quickviewModal.showModal();
  } else {
    dom.quickviewModal.setAttribute("open", "");
  }
}

function closeQuickView() {
  if (typeof dom.quickviewModal.close === "function" && dom.quickviewModal.open) {
    dom.quickviewModal.close();
  } else {
    dom.quickviewModal.removeAttribute("open");
  }
}

function openCheckoutModal() {
  const { itemCount, subtotal, delivery, total } = calculateTotals();
  if (itemCount === 0) return;

  currentOrderId = generateDemoOrderId();
  dom.checkoutOrderId.textContent = currentOrderId;

  const validEntries = Object.keys(cart)
    .map((id) => ({ product: findProductById(id), quantity: cart[id] }))
    .filter((entry) => entry.product && entry.quantity > 0);

  dom.checkoutItemsBody.innerHTML = validEntries
    .map(
      ({ product, quantity }) => `
      <tr>
        <td>${escapeHTML(product.name)}</td>
        <td class="num">${quantity}</td>
        <td class="num">${formatINR(product.price)}</td>
        <td class="num">${formatINR(product.price * quantity)}</td>
      </tr>
    `
    )
    .join("");

  dom.checkoutSubtotal.textContent = formatINR(subtotal);
  dom.checkoutDelivery.innerHTML =
    subtotal >= FREE_DELIVERY_THRESHOLD
      ? `<span class="free-badge">FREE</span> (${formatINR(0)})`
      : formatINR(delivery);
  dom.checkoutGrandTotal.textContent = formatINR(total);

  // Reset form & validation state
  clearFormErrors();
  dom.checkoutFormView.hidden = false;
  dom.checkoutConfirmationView.hidden = true;

  closeCartDrawer();
  document.body.classList.add("no-scroll");

  if (typeof dom.checkoutModal.showModal === "function") {
    dom.checkoutModal.showModal();
  } else {
    dom.checkoutModal.setAttribute("open", "");
  }
}

function closeCheckoutModal() {
  if (typeof dom.checkoutModal.close === "function" && dom.checkoutModal.open) {
    dom.checkoutModal.close();
  } else {
    dom.checkoutModal.removeAttribute("open");
  }
  document.body.classList.remove("no-scroll");
}

function clearFormErrors() {
  [
    [dom.customerName, dom.errorName],
    [dom.customerEmail, dom.errorEmail],
    [dom.customerAddress, dom.errorAddress]
  ].forEach(([input, errorEl]) => {
    input.classList.remove("invalid");
    input.removeAttribute("aria-invalid");
    errorEl.textContent = "";
  });
}

function setFieldError(input, errorEl, message) {
  input.classList.add("invalid");
  input.setAttribute("aria-invalid", "true");
  errorEl.textContent = message;
}

/**
 * Validates optional demo customer fields whenever non-empty values are entered.
 * @returns {boolean}
 */
function validateCheckoutForm() {
  clearFormErrors();
  let isValid = true;

  const name = dom.customerName.value.trim();
  const email = dom.customerEmail.value.trim();
  const address = dom.customerAddress.value.trim();

  if (name && name.length < 2) {
    setFieldError(dom.customerName, dom.errorName, "Please enter at least 2 characters for name.");
    isValid = false;
  }

  if (email) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(email)) {
      setFieldError(dom.customerEmail, dom.errorEmail, "Please enter a valid email address.");
      isValid = false;
    }
  }

  if (address && address.length < 8) {
    setFieldError(dom.customerAddress, dom.errorAddress, "Please enter a fuller demo address or leave blank.");
    isValid = false;
  }

  return isValid;
}

function handleCheckoutSubmit(event) {
  event.preventDefault();
  if (!validateCheckoutForm()) {
    return;
  }

  const { itemCount, total } = calculateTotals();
  if (itemCount === 0) {
    closeCheckoutModal();
    return;
  }

  const customerName = dom.customerName.value.trim();
  dom.confirmOrderId.textContent = currentOrderId;
  dom.confirmItemCount.textContent = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
  dom.confirmTotal.textContent = formatINR(total);

  if (customerName) {
    dom.confirmCustomerRow.hidden = false;
    dom.confirmCustomer.textContent = customerName;
    dom.confirmLead.textContent = `Thank you, ${customerName}. Your demonstration order summary has been generated successfully.`;
  } else {
    dom.confirmCustomerRow.hidden = true;
    dom.confirmLead.textContent = "Thank you for trying NOVA STORE. Your demonstration order summary has been generated successfully.";
  }

  // Clear the cart after simulated demo confirmation
  clearCart(true);
  dom.checkoutForm.reset();

  dom.checkoutFormView.hidden = true;
  dom.checkoutConfirmationView.hidden = false;
  dom.confirmDoneBtn.focus();
}

/* --------------------------------------------------------------------------
   Search, Filter, Sort & Navigation Synchronization
   -------------------------------------------------------------------------- */

function syncSearchInputs(value) {
  viewState.searchQuery = value;
  if (dom.navSearchInput.value !== value) dom.navSearchInput.value = value;
  if (dom.mobileSearchInput.value !== value) dom.mobileSearchInput.value = value;
  if (dom.catalogSearchInput.value !== value) dom.catalogSearchInput.value = value;
  dom.navSearchClear.hidden = value.length === 0;
  renderProducts();
}

function selectCategory(category, shouldScroll = false) {
  viewState.category = category;
  renderCategories();
  renderFilterPills();
  renderProducts();

  if (shouldScroll) {
    document.getElementById("shop").scrollIntoView({ behavior: "smooth" });
  }
}

function resetFilters() {
  viewState.category = "All";
  viewState.sortBy = "default";
  dom.sortSelect.value = "default";
  syncSearchInputs("");
  renderCategories();
  renderFilterPills();
}

function toggleMobileMenu() {
  const isOpen = dom.mobileMenuBtn.getAttribute("aria-expanded") === "true";
  dom.mobileMenuBtn.setAttribute("aria-expanded", String(!isOpen));
  dom.mobileNav.hidden = isOpen;
}

function closeMobileMenu() {
  dom.mobileMenuBtn.setAttribute("aria-expanded", "false");
  dom.mobileNav.hidden = true;
}

/* --------------------------------------------------------------------------
   Event Listeners (Delegation & Accessibility)
   -------------------------------------------------------------------------- */

function bindEvents() {
  // Sticky header subtle shadow on scroll
  window.addEventListener(
    "scroll",
    () => {
      dom.header.classList.toggle("scrolled", window.scrollY > 12);
    },
    { passive: true }
  );

  // Active nav link highlight on scroll
  const sections = ["home", "categories", "shop"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const targetId = `#${entry.target.id}`;
            dom.navLinks.forEach((link) => {
              link.classList.toggle("active", link.getAttribute("href") === targetId);
            });
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );
    sections.forEach((section) => observer.observe(section));
  }

  // Mobile navigation
  dom.mobileMenuBtn.addEventListener("click", toggleMobileMenu);
  dom.mobileNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMobileMenu);
  });
  dom.mobileCartBtn.addEventListener("click", () => {
    closeMobileMenu();
    openCartDrawer();
  });

  // Search inputs (synchronized across navbar, mobile menu & catalog)
  dom.navSearchInput.addEventListener("input", (event) => {
    syncSearchInputs(event.target.value);
  });
  dom.catalogSearchInput.addEventListener("input", (event) => {
    syncSearchInputs(event.target.value);
  });
  dom.mobileSearchInput.addEventListener("input", (event) => {
    syncSearchInputs(event.target.value);
  });
  dom.navSearchClear.addEventListener("click", () => {
    syncSearchInputs("");
    dom.navSearchInput.focus();
  });

  // Pressing Enter in navbar or mobile search jumps smoothly to #shop
  [dom.navSearchForm, dom.mobileSearchForm].forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      closeMobileMenu();
      document.getElementById("shop").scrollIntoView({ behavior: "smooth" });
    });
  });

  // Sort dropdown
  dom.sortSelect.addEventListener("change", (event) => {
    viewState.sortBy = event.target.value;
    renderProducts();
  });

  // Category showcase cards (event delegation)
  dom.categoriesGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    selectCategory(button.dataset.category, true);
  });

  // Filter pills (event delegation)
  dom.filterPills.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    selectCategory(button.dataset.category, false);
  });

  // Reset filters
  dom.resetFiltersBtn.addEventListener("click", resetFilters);

  // Product grid actions (event delegation)
  dom.productGrid.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("[data-action]");
    if (!actionBtn) return;

    const { action, productId } = actionBtn.dataset;
    if (action === "add-to-cart") {
      addToCart(productId);
    } else if (action === "quickview") {
      openQuickView(productId);
    }
  });

  // Quick View modal
  dom.quickviewCloseBtn.addEventListener("click", closeQuickView);
  dom.quickviewModal.addEventListener("click", (event) => {
    if (event.target === dom.quickviewModal) {
      closeQuickView();
      return;
    }
    const addBtn = event.target.closest('[data-action="quickview-add"]');
    if (addBtn) {
      addToCart(addBtn.dataset.productId);
      closeQuickView();
    }
  });

  // Cart drawer triggers & controls
  dom.cartToggleBtn.addEventListener("click", openCartDrawer);
  dom.footerCartBtn.addEventListener("click", openCartDrawer);
  dom.cartCloseBtn.addEventListener("click", closeCartDrawer);
  dom.cartBackdrop.addEventListener("click", closeCartDrawer);
  dom.continueShoppingBtn.addEventListener("click", () => {
    closeCartDrawer();
    document.getElementById("shop").scrollIntoView({ behavior: "smooth" });
  });
  dom.clearCartBtn.addEventListener("click", () => clearCart(false));

  // Cart item quantity & removal (event delegation)
  dom.cartItemsBody.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("[data-action]");
    if (!actionBtn) return;

    const { action, productId } = actionBtn.dataset;
    if (action === "increase") {
      changeQuantity(productId, 1);
    } else if (action === "decrease") {
      changeQuantity(productId, -1);
    } else if (action === "remove") {
      removeItem(productId);
    }
  });

  // Checkout modal
  dom.checkoutBtn.addEventListener("click", openCheckoutModal);
  dom.checkoutCloseBtn.addEventListener("click", closeCheckoutModal);
  dom.checkoutCancelBtn.addEventListener("click", closeCheckoutModal);
  dom.checkoutForm.addEventListener("submit", handleCheckoutSubmit);
  dom.confirmDoneBtn.addEventListener("click", () => {
    closeCheckoutModal();
    document.getElementById("shop").scrollIntoView({ behavior: "smooth" });
  });
  dom.checkoutModal.addEventListener("click", (event) => {
    if (event.target === dom.checkoutModal) {
      closeCheckoutModal();
    }
  });
  dom.checkoutModal.addEventListener("close", () => {
    document.body.classList.remove("no-scroll");
  });

  // Global Escape key handler for drawer
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (dom.cartDrawer.classList.contains("open")) {
        closeCartDrawer();
      }
      if (dom.mobileMenuBtn.getAttribute("aria-expanded") === "true") {
        closeMobileMenu();
      }
    }
  });
}

/* --------------------------------------------------------------------------
   Initialization
   -------------------------------------------------------------------------- */

function init() {
  if (dom.heroImage) {
    attachImageFallback(dom.heroImage);
  }
  if (dom.heroProductCount) {
    dom.heroProductCount.textContent = String(products.length);
  }

  loadCart();
  renderCategories();
  renderFilterPills();
  renderProducts();
  renderCart();
  bindEvents();
}

document.addEventListener("DOMContentLoaded", init);
