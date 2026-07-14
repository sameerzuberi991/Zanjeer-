// Send a WhatsApp text message via the Meta Graph API.
// DEMO: without WHATSAPP_TOKEN this becomes log-only, so the /retailer
// chat simulator (which reads replies from the webhook HTTP response)
// keeps working with zero Meta setup.
const GRAPH_URL = 'https://graph.facebook.com/v20.0';

export async function sendText(to, body) {
  console.log(`→ outbound to ${to}: ${body.replaceAll('\n', ' | ')}`);

  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.log('  (WhatsApp creds not set — message logged only)');
    return;
  }

  try {
    const res = await fetch(`${GRAPH_URL}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body },
      }),
    });
    if (!res.ok) {
      console.error(`  WhatsApp send failed (${res.status}):`, await res.text());
    }
  } catch (err) {
    // DEMO: never let a send failure crash the webhook mid-demo.
    console.error('  WhatsApp send error:', err.message);
  }
}
