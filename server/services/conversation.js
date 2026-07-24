// Pure helpers for the reorder bot's conversation — no I/O, unit-testable.

const PKR = (n) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;
export { PKR };

// Pull an explicit quantity out of a free-text item line WITHOUT being fooled by
// pack sizes baked into product names ("50g", "800ml", "39g"). Only a leading
// number, or a number after an explicit "x", counts as a quantity.
//   "3 tikka"          → { qty: 3,    query: "tikka" }
//   "tikka masala x 2" → { qty: 2,    query: "tikka masala" }
//   "Chaat Masala 50g" → { qty: null, query: "Chaat Masala 50g" }
export function parseQuantity(text) {
  const t = String(text || '').trim();
  let m = t.match(/^(\d{1,4})\s*(?:x|×)?\s+(.+)$/i);
  if (m) return { qty: toQty(m[1]), query: m[2].trim() };
  m = t.match(/^(.+?)\s*(?:x|×)\s*(\d{1,4})$/i);
  if (m) return { qty: toQty(m[2]), query: m[1].trim() };
  return { qty: null, query: t };
}

function toQty(s) {
  const n = parseInt(s, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// A quantity reply on its own ("5", "x5", "5 units"). Returns null if not a
// sensible positive integer.
export function parseCount(text) {
  const m = String(text || '').match(/\d{1,4}/);
  if (!m) return null;
  return toQty(m[0]);
}

// Case-insensitive product match: an exact name wins outright, otherwise every
// product whose name contains the query. Returns an array (0, 1, or many).
export function matchProducts(catalog, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const exact = catalog.filter((p) => p.name.toLowerCase() === q);
  if (exact.length) return exact;
  return catalog.filter((p) => p.name.toLowerCase().includes(q));
}

// Add (or top up) a line in the cart, mutating and returning it.
export function addToCart(cart, product, quantity) {
  const existing = cart.find((i) => i.product_id === product.id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({
      product_id: product.id,
      name: product.name,
      unit_price: product.unit_price,
      quantity,
    });
  }
  return cart;
}

export function cartTotal(items) {
  return items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);
}

// Numbered line items with per-line subtotals.
export function formatItems(items) {
  return items
    .map((i, idx) => `${idx + 1}. ${i.name} × ${i.quantity} — ${PKR(i.quantity * i.unit_price)}`)
    .join('\n');
}

// Full order summary + total, ready to confirm.
export function formatSummary(items, { heading } = {}) {
  const head = heading ? `${heading}\n\n` : '';
  return (
    `${head}${formatItems(items)}\n\n` +
    `Total: *${PKR(cartTotal(items))}*\n\n` +
    `Reply *CONFIRM* to place this order, or *cancel* to start over.`
  );
}
