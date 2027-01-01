// Supabase Edge Function: Admin-only provisioning of real auth.users logins for CSV imports.
// Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server side (never exposed to clients).
import { createClient } from 'jsr:@supabase/supabase-js@2';

interface ProvisionUserPayload {
  email: string;
  full_name: string;
  employee_code?: string | null;
  phone?: string | null;
  roles?: string[];
  department_id?: string | null;
  hostel_id?: string | null;
  temp_password?: string;
}

const ALLOWED_ROLES = new Set([
  'admin',
  'md',
  'principal',
  'hod',
  'class_incharge',
  'faculty',
  'warden',
  'security_guard',
  'library_staff',
  'student',
  'parent',
]);

function generateTempPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#';
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    });
  }

  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  };

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';

  if (!supabaseUrl || !serviceRoleKey || !authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Unauthorized or missing server configuration.' }), {
      status: 401,
      headers: corsHeaders,
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const jwt = authHeader.slice('Bearer '.length);
  const { data: callerData, error: callerErr } = await adminClient.auth.getUser(jwt);
  if (callerErr || !callerData.user) {
    return new Response(JSON.stringify({ error: 'Invalid session token.' }), { status: 401, headers: corsHeaders });
  }

  // Strictly require active admin or principal role before creating auth users
  const { data: callerRoles, error: roleCheckErr } = await adminClient
    .from('user_roles')
    .select('role')
    .eq('user_id', callerData.user.id)
    .eq('is_active', true);

  const authorized =
    !roleCheckErr &&
    (callerRoles ?? []).some((r) => r.role === 'admin' || r.role === 'principal');

  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Admin or Principal role required.' }), {
      status: 403,
      headers: corsHeaders,
    });
  }

  let body: { users?: ProvisionUserPayload[] };
  try {
    body = (await req.json()) as { users?: ProvisionUserPayload[] };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload.' }), { status: 400, headers: corsHeaders });
  }

  const users = Array.isArray(body.users) ? body.users.slice(0, 50) : [];
  if (users.length === 0) {
    return new Response(JSON.stringify({ error: 'No users provided.' }), { status: 400, headers: corsHeaders });
  }

  const results: Array<{
    email: string;
    status: 'created' | 'existing_updated' | 'failed';
    tempPassword?: string;
    error?: string;
  }> = [];

  for (const row of users) {
    const email = String(row.email ?? '').trim().toLowerCase();
    const fullName = String(row.full_name ?? '').trim();
    if (!email.includes('@') || !fullName) {
      results.push({ email, status: 'failed', error: 'Missing valid email or full name.' });
      continue;
    }

    const tempPassword =
      row.temp_password && row.temp_password.length >= 8
        ? row.temp_password
        : generateTempPassword();

    try {
      const { data: existingProfile } = await adminClient
        .from('profiles')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      let userId: string;
      let status: 'created' | 'existing_updated' = 'existing_updated';

      if (existingProfile?.id) {
        userId = String(existingProfile.id);
      } else {
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });
        if (createErr || !created.user) {
          results.push({ email, status: 'failed', error: createErr?.message ?? 'Account creation failed.' });
          continue;
        }
        userId = created.user.id;
        status = 'created';
      }

      const { error: profErr } = await adminClient.from('profiles').upsert({
        id: userId,
        email,
        full_name: fullName,
        employee_code: row.employee_code || null,
        phone: row.phone || null,
        is_active: true,
      });

      if (profErr) {
        results.push({ email, status: 'failed', error: profErr.message });
        continue;
      }

      const safeRoles = (row.roles ?? ['student']).filter((r) => ALLOWED_ROLES.has(r));
      if (safeRoles.length > 0) {
        const roleRows = safeRoles.map((role) => ({
          user_id: userId,
          role,
          department_id: role === 'faculty' || role === 'hod' || role === 'class_incharge' ? row.department_id ?? null : null,
          class_id: null,
          hostel_id: role === 'warden' ? row.hostel_id ?? null : null,
          is_active: true,
        }));
        await adminClient.from('user_roles').upsert(roleRows, {
          onConflict: 'user_id,role,department_id,class_id,hostel_id',
          ignoreDuplicates: true,
        });
      }

      results.push(
        status === 'created'
          ? { email, status, tempPassword }
          : { email, status }
      );
    } catch (err) {
      results.push({
        email,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Unexpected provisioning error.',
      });
    }
  }

  return new Response(JSON.stringify({ results }), { status: 200, headers: corsHeaders });
});
