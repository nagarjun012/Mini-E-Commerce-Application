# NOVA STORE — Mini E-Commerce Web Application

A responsive, interactive Mini E-Commerce web application built as an **InternCircle Project 05 (Full Stack Web Development)** submission.

**NOVA STORE** presents a curated catalog of modern tech and everyday lifestyle essentials driven entirely by JavaScript product objects, complete with dynamic rendering, category filtering, live search, price sorting, persistent LocalStorage cart state, accurate INR pricing logic, and an accessible checkout preview modal.

---

## Project Option Chosen

From the InternCircle Project 05 options (*Interactive Quiz* vs. *Mini E-Commerce App*), this submission implements the **Mini E-Commerce App** with a fully interactive shopping cart and demonstration checkout preview.

---

## Technologies Used

- **HTML5** — Semantic structure, accessible landmarks, and native `<dialog>` modals
- **CSS3** — Custom properties (design tokens), Flexbox, CSS Grid, smooth transitions, and responsive breakpoints
- **Vanilla JavaScript (ES6+)** — Dynamic DOM rendering, event delegation, array methods (`map`, `filter`, `find`, `reduce`, `sort`), and state management
- **Web Storage API (`localStorage`)** — Client-side cart persistence across browser reloads
- **Currency Formatting** — Native `Number.prototype.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })`

No frameworks, build tools, or backend dependencies are required.

---

## Main Features

- **Responsive Navigation Bar** — Brand logo, working section links (`Home`, `Shop`, `Categories`), synchronized live search, dynamic cart badge, and collapsible mobile menu
- **Editorial Hero & Category Showcase** — Quick jump CTAs (`Explore Collection`, `View Categories`) and interactive category cards displaying live item counts
- **Dynamic Product Catalog (12 Unique Products)** — Rendered completely from `js/products.js` with studio photography, automatic fallback handling (`assets/images/fallback.svg`), badges, star ratings, INR prices, and Quick View modal
- **Search, Filter & Sort** — Case-insensitive search by product name or category, category filter pills, sorting (Featured, Price Low–High, Price High–Low, Top Rated, Name A–Z), and empty-results feedback with one-click reset
- **Interactive Shopping Cart Drawer** — Slide-over drawer with a semantic item table showing thumbnail, unit price, `−` / `+` quantity buttons, item subtotal, manual remove button, free-delivery progress bar, clear-cart control, and friendly empty-cart state
- **Persistent Cart State** — Automatic saving/loading from `localStorage` with defensive validation against corrupted JSON, unknown product IDs, and invalid quantities
- **Accessible Checkout Preview Modal** — Native `<dialog>` summarizing the generated demo order ID, all selected items, quantities, unit prices, subtotal, delivery fee, and grand total, plus optional validated demo customer fields and a confirmation screen
- **UX & Accessibility** — Subtle toast notifications (`aria-live="polite"`), keyboard `Escape` support, focus restoration, reduced-motion respect, and mobile-first touch-friendly layout

---

## Folder Structure

```text
nova-store/
├── index.html          # Semantic HTML5 layout, cart drawer, and checkout dialogs
├── css/
│   └── style.css       # Design tokens, editorial styling, and responsive rules
├── js/
│   ├── products.js     # Array of 12 fictional product objects (numeric INR prices)
│   └── app.js          # Catalog rendering, cart state, pricing, LocalStorage, modals
├── assets/
│   └── images/         # Local hero image, 12 product photos, and fallback.svg
└── README.md           # Project documentation and verification guide
```

---

## How to Run Locally (VS Code Live Server)

1. Open the `nova-store` folder in **Visual Studio Code**.
2. Install the **Live Server** extension (by Ritwick Dey) if not already installed.
3. Right-click `index.html` and choose **Open with Live Server**.
4. Your default browser will open the store (typically at `http://127.0.0.1:5500/nova-store/index.html`).

Because the app uses plain local scripts without ES module CORS requirements, it also works cleanly on static hosts (GitHub Pages, Netlify, Vercel) or directly in modern browsers.

---

## Cart State & Price Calculation Explanation

The cart is stored as a plain JavaScript object keyed by **product ID** (never by array index), mapping each ID to its integer quantity:

```js
// Example cart state
{
  "1": 2,   // 2 × Wireless Headphones (₹2,999 each)
  "11": 1   // 1 × Phone Stand (₹250 each)
}
```

### Core Functions (`js/app.js`)

| Function | Responsibility |
| --- | --- |
| `addToCart(id)` | Validates the product ID, increments its quantity, saves, re-renders, and notifies the user |
| `changeQuantity(id, delta)` | Updates item quantity by `delta` (`+1` / `-1`) and deletes the key automatically when quantity reaches `0` |
| `removeItem(id)` | Removes an item completely from the cart by its product ID |
| `calculateTotals()` | Uses `Array.prototype.reduce()` to sum line items and compute delivery fee and grand total |
| `renderCart()` | Updates the header badge, free-delivery progress bar, cart table, summary amounts, and empty state |
| `saveCart()` | Serializes the cart object with `JSON.stringify()` into `localStorage` |
| `loadCart()` | Reads and parses `localStorage` with `JSON.parse()`, safely filtering out malformed or invalid entries |

### Delivery Fee Rules

- **Empty cart (`subtotal === 0`):** `₹0.00` delivery fee
- **Subtotal below `₹500` (`0 < subtotal < 500`):** `₹40.00` flat delivery fee
- **Subtotal `₹500` or above (`subtotal >= 500`):** `₹0.00` (Free delivery)

**Formula:** `Grand Total = Subtotal + Delivery Fee`

All product prices are stored strictly as numbers in `js/products.js` and formatted into INR only during rendering using:

```js
amount.toLocaleString("en-IN", {
  style: "currency",
  currency: "INR"
});
```

#### Quick Boundary Test Items

- `1 × Travel Organizer` (`₹499`) → `₹40.00` delivery → `₹539.00` grand total
- `1 × Phone Stand` (`₹250`) → `₹40.00` delivery → `₹290.00` grand total
- `2 × Phone Stand` (`₹500`) → `₹0.00` (Free) delivery → `₹500.00` grand total

---

## LocalStorage Persistence Explanation

Whenever the cart changes, `saveCart()` writes the serialized JSON string to `localStorage` under the key `nova_store_cart`.

On page load (`DOMContentLoaded`), `loadCart()` parses the stored JSON inside a `try/catch` block. It checks that the parsed value is a plain object, verifies that every key matches an existing product ID in `products`, and ensures every quantity is a positive integer. This guarantees missing, corrupted, or manually edited LocalStorage values never break price calculations or UI rendering.

---

## Checkout Demonstration Disclaimer

The checkout modal is a **front-end demonstration only**:

- No payment gateway is connected.
- No credit/debit card numbers, CVV codes, UPI PINs, or banking credentials are requested or collected.
- All customer fields (name, email, delivery address) are optional and used strictly to demonstrate client-side validation and confirmation UI.
- Confirming a demo order displays a generated demonstration order ID and confirmation message confirming that **no actual purchase or payment has taken place**, then clears the demo cart.
