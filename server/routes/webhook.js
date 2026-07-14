import { Router } from 'express';
import { supabase } from '../db.js';
import { sendText } from '../services/whatsapp.js';
import { suggestReorder, placeOrder } from '../services/reorder.js';

const router = Router();

// DEMO: conversation state lives in memory (phone → { step, suggestion }).
// A server restart just resets everyone to the greeting — fine for a demo.
const sessions = new Map();

const PKR = (n) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;

// GET /webhook — Meta verification handshake.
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

// POST /webhook — incoming messages (real WhatsApp and the /retailer simulator
// send the identical payload shape, so this is the single entry point).
router.post('/', async (req, res) => {
  try {
    const message = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message || message.type !== 'text') {
      // Status callbacks (delivered/read receipts etc.) — acknowledge and move on.
      return res.status(200).json({ replies: [] });
    }

    const from = message.from;
    const text = (message.text?.body || '').trim();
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
  const lower = text.toLowerCase();
  const wantsReorder = lower === '1' || lower.includes('reorder') || lower.includes('order');
  const confirms = ['confirm', 'yes', 'y', 'ok', 'haan', 'ji'].includes(lower);

  if (session.step === 'suggested' && confirms) {
    const orderId = await placeOrder(retailer.id, session.suggestion);
    sessions.delete(phone);
    return [
      `✅ Order #${orderId} confirmed — total ${PKR(session.suggestion.total)}.\n` +
        `Your distributor has been notified and will deliver to ${retailer.area}. Shukriya!`,
    ];
  }

  if (wantsReorder) {
    const suggestion = await suggestReorder(retailer.id);
    if (suggestion.items.length === 0) {
      return ['We could not find any order history for your store yet. Please contact your distributor.'];
    }
    sessions.set(phone, { step: 'suggested', suggestion });
    const lines = suggestion.items.map(
      (i, idx) => `${idx + 1}. ${i.name} × ${i.quantity} — ${PKR(i.quantity * i.unit_price)}`
    );
    return [
      `Here is your usual order, ${retailer.name}:\n\n${lines.join('\n')}\n\n` +
        `Total: *${PKR(suggestion.total)}*\n\nReply *CONFIRM* to place this order.`,
    ];
  }

  if (session.step === 'suggested') {
    // Mid-flow but not a confirmation — gentle re-prompt, never a crash.
    return ['Reply *CONFIRM* to place the suggested order, or *1* to see it again.'];
  }

  return [
    `Salaam ${retailer.name}! 👋 Welcome to Zanjeer.\n\nReply *1* to reorder your usual items.`,
  ];
}

export default router;
