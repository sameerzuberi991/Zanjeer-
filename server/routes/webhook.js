import { Router } from 'express';
import { supabase } from '../db.js';
import { sendText } from '../services/whatsapp.js';
import { getLastOrder, getCatalog, placeOrder } from '../services/reorder.js';
import {
  PKR,
  parseQuantity,
  parseCount,
  matchProducts,
  addToCart,
  cartTotal,
  formatItems,
  formatSummary,
} from '../services/conversation.js';

const router = Router();

// DEMO: conversation state lives in memory (phone → session). A server restart
// just resets everyone to the greeting — fine for a demo.
//   session.step: 'idle' | 'menu' | 'confirming' | 'building' | 'awaiting_qty'
//   session.cart: line items being built   session.catalog: cached product list
//   session.suggestion: the order awaiting CONFIRM
//   session.pending: product awaiting a quantity reply
const sessions = new Map();

// GET /webhook — Meta verification handshake. WaSender has no GET handshake
// (it verifies via the X-Webhook-Signature header on POST), so this is a no-op
// for WaSender but harmless to leave mounted.
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    console.log('Webhook verified by Meta');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Pull { from, text } out of either provider's payload (and the /retailer
// simulator, which mimics the Meta shape). Returns null for anything that isn't
// an inbound text message (status callbacks, receipts, media, echoes of our own
// sends), so the caller can just acknowledge those.
function normalizeInbound(body) {
  // Meta / simulator shape: entry[].changes[].value.messages[]
  const meta = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (meta) {
    if (meta.type !== 'text') return null;
    return { from: meta.from, text: (meta.text?.body || '').trim() };
  }

  // WaSender shape: data.messages is a single object.
  const msg = body?.data?.messages;
  if (msg) {
    if (msg.key?.fromMe) return null; // ignore echoes of our own outbound
    // Prefer the "cleaned" phone fields — remoteJid can be a @lid, not a number.
    const from = msg.key?.cleanedSenderPn || msg.key?.cleanedParticipantPn || msg.key?.remoteJid;
    const text = (msg.messageBody || msg.message?.conversation || '').trim();
    if (!from || !text) return null;
    return { from, text };
  }

  return null;
}

// WaSender signs each webhook with the X-Webhook-Signature header, which must
// equal the Webhook Secret you set in the dashboard. We only enforce this for
// WaSender-shaped payloads that carry the header, so the Meta handshake and the
// local /retailer simulator (neither sends the header) are unaffected.
function wasenderSignatureOk(req) {
  const secret = process.env.WASENDER_WEBHOOK_SECRET;
  const signature = req.get('x-webhook-signature');
  if (!secret) return true;             // not configured → don't block
  if (!signature) return true;          // no header → not a WaSender request
  return signature === secret;
}

// POST /webhook — incoming messages. Real WhatsApp (Meta or WaSender) and the
// /retailer simulator all funnel through here; normalizeInbound() smooths over
// the payload differences so the logic below is provider-agnostic.
router.post('/', async (req, res) => {
  try {
    if (!wasenderSignatureOk(req)) {
      console.warn('Rejected webhook: bad X-Webhook-Signature');
      return res.status(401).json({ error: 'invalid signature' });
    }

    const inbound = normalizeInbound(req.body);
    if (!inbound) {
      // Status callbacks (delivered/read receipts etc.) — acknowledge and move on.
      return res.status(200).json({ replies: [] });
    }

    const { from, text } = inbound;
    console.log(`← inbound from ${from}: ${text}`);

    const replies = await handleMessage(from, text);

    // Send via WhatsApp (no-ops without creds) AND return replies in the HTTP
    // response — Meta ignores the body, the chat simulator renders it.
    for (const reply of replies) await sendText(from, reply);
    return res.status(200).json({ replies });
  } catch (err) {
    console.error('Webhook error:', err.message);
    // DEMO: always 200 so Meta doesn't retry-storm us mid-demo.
    return res.status(200).json({ replies: ['Sorry, something went wrong on our side. Please try again.'] });
  }
});

const CONFIRM_WORDS = ['confirm', 'yes', 'y', 'ok', 'okay', 'haan', 'ji', 'done', 'finish'];
const CANCEL_WORDS = ['cancel', 'stop', 'exit', 'reset'];
const GREETING_RE = /\b(salaam|salam|assalam|aoa|hi|hello|hey|start)\b/i;

function menuText(name) {
  return (
    `Salaam ${name}! 👋 Welcome to Zanjeer.\n\n` +
    `What would you like to do?\n\n` +
    `*1* — Reorder your last order\n` +
    `*2* — Build a new order\n\n` +
    `Reply *1* or *2*.`
  );
}

async function handleMessage(phone, text) {
  const { data: retailer, error } = await supabase
    .from('retailers')
    .select('id, name, area')
    .eq('phone', phone)
    .maybeSingle();
  // A DB failure must not masquerade as "number not registered".
  if (error) throw new Error(`retailer lookup: ${error.message}`);

  if (!retailer) {
    return [
      'Salaam! This number is not registered with Zanjeer yet. ' +
        'Please contact your distributor to get set up.',
    ];
  }

  const session = sessions.get(phone) || { step: 'idle' };
  const lower = text.trim().toLowerCase();

  // Global escape hatch from any step.
  if (CANCEL_WORDS.includes(lower)) {
    sessions.delete(phone);
    return [`No problem — cancelled.\n\n${menuText(retailer.name)}`];
  }

  // Route by conversation step.
  if (session.step === 'confirming') return handleConfirming(phone, retailer, lower);
  if (session.step === 'awaiting_qty') return handleAwaitingQty(phone, retailer, session, text, lower);
  if (session.step === 'building') return handleBuilding(phone, retailer, session, text, lower);

  // idle / menu: menu choices, otherwise (re)greet.
  if (lower === '1') return startReorderLast(phone, retailer);
  if (lower === '2') return startNewOrder(phone, retailer);

  sessions.set(phone, { step: 'menu' });
  if (GREETING_RE.test(lower) || session.step === 'idle' || lower === 'menu') {
    return [menuText(retailer.name)];
  }
  return [`Sorry, I didn't catch that.\n\n${menuText(retailer.name)}`];
}

// --- Option 1: reorder the last order -------------------------------------
async function startReorderLast(phone, retailer) {
  const last = await getLastOrder(retailer.id);
  if (!last) {
    sessions.set(phone, { step: 'menu' });
    return [
      `You don't have any past orders yet, ${retailer.name}.\n\n` +
        `Reply *2* to build a new order.`,
    ];
  }
  sessions.set(phone, { step: 'confirming', suggestion: last });
  return [
    formatSummary(last.items, { heading: `Here is your last order, ${retailer.name}:` }),
  ];
}

// --- Option 2: build a new order ------------------------------------------
async function startNewOrder(phone, retailer) {
  const catalog = await getCatalog();
  sessions.set(phone, { step: 'building', cart: [], catalog });
  const available = catalog.map((p) => `• ${p.name} — ${PKR(p.unit_price)}`).join('\n');
  return [
    `Let's build your order, ${retailer.name}. 🛒\n\n` +
      `Type an item name to add it — you can include a quantity, e.g. *3 Tikka Masala*.\n\n` +
      `*Available items:*\n${available}\n\n` +
      `Type *done* when you're finished, or *cancel* to stop.`,
  ];
}

function handleBuilding(phone, retailer, session, text, lower) {
  if (CONFIRM_WORDS.includes(lower)) {
    if (session.cart.length === 0) {
      return ['Your order is empty. Type an item name to add it, e.g. *Tikka Masala*.'];
    }
    sessions.set(phone, { ...session, step: 'confirming', suggestion: { items: session.cart, total: cartTotal(session.cart) } });
    return [formatSummary(session.cart, { heading: 'Here is your order:' })];
  }

  const { qty, query } = parseQuantity(text);
  if (!query || /^\d+$/.test(query) || query.length < 2) {
    return ['Please type an item name, e.g. *Tikka Masala*. Type *done* when finished.'];
  }

  const matches = matchProducts(session.catalog, query);
  if (matches.length === 0) {
    return [`❌ Sorry, we don't stock "${query.trim()}".\n\nTry another item, or type *done* to finish.`];
  }
  if (matches.length > 1) {
    const opts = matches.slice(0, 6).map((p) => `• ${p.name}`).join('\n');
    return [`Which one did you mean?\n\n${opts}\n\nPlease type the item's full name.`];
  }

  const product = matches[0];
  if (qty) {
    addToCart(session.cart, product, qty);
    sessions.set(phone, session);
    return [addedText(product.name, qty, session.cart)];
  }

  // Found the product but no quantity given — ask for it.
  sessions.set(phone, { ...session, step: 'awaiting_qty', pending: product });
  return [`How many *${product.name}*? Reply with a number, e.g. *5*.`];
}

function handleAwaitingQty(phone, retailer, session, text, lower) {
  const n = parseCount(text);
  if (!n) {
    return [`Please reply with a quantity — just a number, e.g. *5*. (Or type *cancel*.)`];
  }
  addToCart(session.cart, session.pending, n);
  const name = session.pending.name;
  sessions.set(phone, { step: 'building', cart: session.cart, catalog: session.catalog });
  return [addedText(name, n, session.cart)];
}

function addedText(name, qty, cart) {
  return (
    `Added *${qty} × ${name}*.\n\n` +
    `Your order so far:\n${formatItems(cart)}\n\n` +
    `Total: *${PKR(cartTotal(cart))}*\n\n` +
    `Add another item, or type *done* to finish.`
  );
}

// --- Confirmation (shared by both flows) ----------------------------------
async function handleConfirming(phone, retailer, lower) {
  const session = sessions.get(phone);
  if (CONFIRM_WORDS.includes(lower)) {
    const orderId = await placeOrder(retailer.id, session.suggestion);
    sessions.delete(phone);
    return [
      `✅ Order #${orderId} confirmed — total ${PKR(session.suggestion.total)}.\n` +
        `Your distributor has been notified and will deliver to ${retailer.area}. Shukriya!`,
    ];
  }
  if (lower === '2') return startNewOrder(phone, retailer);
  if (lower === '1') return startReorderLast(phone, retailer);
  return ['Reply *CONFIRM* to place this order, *2* to build a different one, or *cancel* to start over.'];
}

export default router;
