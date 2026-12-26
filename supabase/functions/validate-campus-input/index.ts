// Supabase Edge Function: Server-Side Input Validation Gate (Deno)
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ valid: false, error: 'Malformed JSON body' }), { status: 400 });
  }

  const kind = String(body.kind ?? '');
  if (kind === 'canteen_order') {
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0 || items.length > 25) {
      return new Response(JSON.stringify({ valid: false, error: 'Order must have 1 to 25 items.' }), { status: 422 });
    }
    const invalidQty = items.some((it) => {
      const q = Number((it as Record<string, unknown>)?.qty);
      return !Number.isInteger(q) || q < 1 || q > 20;
    });
    if (invalidQty) {
      return new Response(JSON.stringify({ valid: false, error: 'Item qty must be an integer 1..20.' }), { status: 422 });
    }
    return new Response(JSON.stringify({ valid: true }), { status: 200 });
  }

  if (kind === 'complaint') {
    const desc = String(body.description ?? '').trim();
    if (desc.length < 10 || desc.length > 2000) {
      return new Response(JSON.stringify({ valid: false, error: 'Complaint description must be 10..2000 chars.' }), { status: 422 });
    }
    return new Response(JSON.stringify({ valid: true }), { status: 200 });
  }

  return new Response(JSON.stringify({ valid: false, error: 'Unsupported payload kind.' }), { status: 400 });
});
