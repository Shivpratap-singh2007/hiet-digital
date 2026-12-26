// Supabase Edge Function: Payment Webhook Signature Verifier (Deno runtime)
// Configure PAYMENT_WEBHOOK_SECRET as a server-side secret via:
//   supabase secrets set PAYMENT_WEBHOOK_SECRET=<your_provider_webhook_secret>

const encoder = new TextEncoder();

function timingSafeEqualsHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function computeHmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const secret = Deno.env.get('PAYMENT_WEBHOOK_SECRET') ?? '';
  const signatureHeader = req.headers.get('x-webhook-signature') ?? '';
  const timestampHeader = req.headers.get('x-webhook-timestamp') ?? '';

  if (!secret || !signatureHeader || !timestampHeader) {
    return new Response(JSON.stringify({ error: 'Missing webhook headers or server secret' }), {
      status: 400,
    });
  }

  const ts = Number(timestampHeader);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) {
    return new Response(JSON.stringify({ error: 'Webhook timestamp outside 5-minute window' }), {
      status: 401,
    });
  }

  const rawBody = await req.text();
  const expected = await computeHmacSha256Hex(secret, `${ts}.${rawBody}`);
  const provided = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase();

  if (!timingSafeEqualsHex(expected, provided)) {
    return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), { status: 401 });
  }

  return new Response(JSON.stringify({ verified: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
