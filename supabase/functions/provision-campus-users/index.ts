// Supabase Edge Function: Admin-only Bulk CSV/Excel User Provisioning (Students + Faculty & Staff).
// - Handles CORS preflight cleanly and ALWAYS returns JSON on success & errors.
// - Resolves branch_code -> department_id, hostel_name/gender -> hostel_id, and auto-finds/creates classes.
// - Enforces duplicate protection ('skip' | 'update') without EVER overwriting existing passwords, attendance, or sessions.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const DEFAULT_TEMP_PASSWORD = 'Hiet@2026';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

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

interface ImportUserRow {
  entity_type?: 'students' | 'staff';
  email: string;
  full_name: string;
  employee_code?: string | null;
  roll_no?: string | null;
  phone?: string | null;
  parent_phone?: string | null;
  gender?: 'male' | 'female' | 'other';
  residence_type?: 'day_scholar' | 'hosteler';
  branch_code?: string | null;
  semester?: number | null;
  section?: string | null;
  hostel_name?: string | null;
  roles?: string[];
  designation?: string | null;
}

function jsonResponse(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), { status, headers: CORS_HEADERS });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server environment is missing Supabase credentials.' }, 500);
    }
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const jwt = authHeader.slice('Bearer '.length);
    const { data: callerData, error: callerErr } = await adminClient.auth.getUser(jwt);
    if (callerErr || !callerData.user) {
      return jsonResponse({ error: 'Invalid or expired session. Please sign in again.' }, 401);
    }

    const { data: callerRoles, error: roleCheckErr } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', callerData.user.id)
      .eq('is_active', true);

    const authorized =
      !roleCheckErr &&
      (callerRoles ?? []).some((r) => r.role === 'admin' || r.role === 'principal');

    if (!authorized) {
      return jsonResponse({ error: 'Admin or Principal permission required for bulk imports.' }, 403);
    }

    let body: {
      duplicateMode?: 'skip' | 'update';
      defaultBranchCode?: string;
      users?: ImportUserRow[];
    };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return jsonResponse({ error: 'Malformed JSON body.' }, 400);
    }

    const duplicateMode: 'skip' | 'update' = body.duplicateMode === 'update' ? 'update' : 'skip';
    const fallbackBranch = String(body.defaultBranchCode ?? 'CSE').trim().toUpperCase();
    const users = Array.isArray(body.users) ? body.users.slice(0, 100) : [];

    if (users.length === 0) {
      return jsonResponse({ error: 'No user rows were provided.' }, 400);
    }

    // Load live reference catalogs once (departments, hostels, classes)
    const [deptsRes, hostelsRes, classesRes] = await Promise.all([
      adminClient.from('departments').select('id, code, name'),
      adminClient.from('hostels').select('id, code, name, hostel_type'),
      adminClient.from('classes').select('id, department_id, semester, section, academic_year'),
    ]);

    const depts = deptsRes.data ?? [];
    const hostels = hostelsRes.data ?? [];
    const classes = [...(classesRes.data ?? [])];

    const resolveDeptId = (branchCode?: string | null): string | null => {
      const code = (branchCode || fallbackBranch || 'CSE').trim().toUpperCase();
      const matched =
        depts.find((d) => String(d.code).toUpperCase() === code) ??
        depts.find((d) => String(d.code).toUpperCase() === fallbackBranch) ??
        depts[0];
      return matched ? String(matched.id) : null;
    };

    const resolveHostelId = (
      rawName: string | null | undefined,
      gender: 'male' | 'female' | 'other',
      isHosteler: boolean
    ): { hostelId: string | null; error?: string } => {
      const clean = (rawName ?? '').trim().toLowerCase();
      if (clean) {
        const exact = hostels.find(
          (h) => String(h.name).toLowerCase() === clean || String(h.code).toLowerCase() === clean
        );
        if (exact) {
          if (
            (exact.hostel_type === 'girls' && gender === 'male') ||
            (exact.hostel_type === 'boys' && gender === 'female')
          ) {
            return { hostelId: null, error: `Hostel isolation error: ${gender} cannot be assigned to ${exact.name}.` };
          }
          return { hostelId: String(exact.id) };
        }
        const wantsGirls = /\bgirls?\b|\bwomen\b|\bfemale\b/.test(clean);
        const wantsBoys = /\bboys?\b|\bmen\b|\bmale\b/.test(clean);
        if (wantsGirls && gender === 'male') {
          return { hostelId: null, error: 'Hostel isolation error: male cannot be assigned to Girls Hostel.' };
        }
        if (wantsBoys && gender === 'female') {
          return { hostelId: null, error: 'Hostel isolation error: female cannot be assigned to Boys Hostel.' };
        }
        const byType = hostels.find((h) => h.hostel_type === (wantsGirls ? 'girls' : wantsBoys ? 'boys' : ''));
        if (byType) return { hostelId: String(byType.id) };
      }

      if (isHosteler) {
        const desired = gender === 'female' ? 'girls' : 'boys';
        const match = hostels.find((h) => h.hostel_type === desired);
        return { hostelId: match ? String(match.id) : null };
      }
      return { hostelId: null };
    };

    const ensureClassId = async (deptId: string, semester: number, section: string): Promise<string | null> => {
      const cleanSec = (section || 'A').trim().toUpperCase();
      const existing = classes.find(
        (c) =>
          String(c.department_id) === deptId &&
          Number(c.semester) === semester &&
          String(c.section).toUpperCase() === cleanSec
      );
      if (existing) return String(existing.id);

      const { data: created, error } = await adminClient
        .from('classes')
        .insert({
          department_id: deptId,
          semester,
          section: cleanSec,
          academic_year: '2026-27',
        })
        .select('id, department_id, semester, section, academic_year')
        .single();
      if (error || !created) return null;
      classes.push(created);
      return String(created.id);
    };

    // Build auth email lookup once (handles existing auth.users rows even if profile is missing)
    const authEmailToId = new Map<string, string>();
    try {
      const { data: listData } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of listData?.users ?? []) {
        if (u.email) authEmailToId.set(u.email.toLowerCase(), u.id);
      }
    } catch {
      // Fall back to per-row profile lookup
    }

    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const failedRows: Array<{ row: number; email: string; message: string }> = [];

    for (let i = 0; i < users.length; i += 1) {
      const row = users[i];
      const rowNum = i + 2;
      const email = String(row.email ?? '').trim().toLowerCase();
      const fullName = String(row.full_name ?? '').trim();
      const isStudent = row.entity_type === 'students' || Boolean(row.roll_no);
      const gender: 'male' | 'female' | 'other' =
        row.gender === 'female' ? 'female' : row.gender === 'other' ? 'other' : 'male';
      const rollNo = row.roll_no ? String(row.roll_no).trim() : null;
      const employeeCode = row.employee_code ? String(row.employee_code).trim() : null;

      if (!email.includes('@') || !fullName) {
        failedRows.push({ row: rowNum, email, message: 'Missing valid email or full name.' });
        continue;
      }

      try {
        // Check existing records by email, roll_no, or employee_code
        let existingUserId: string | null = authEmailToId.get(email) ?? null;

        if (!existingUserId) {
          const { data: byEmail } = await adminClient
            .from('profiles')
            .select('id')
            .ilike('email', email)
            .maybeSingle();
          if (byEmail?.id) existingUserId = String(byEmail.id);
        }

        if (!existingUserId && isStudent && rollNo) {
          const { data: byRoll } = await adminClient
            .from('student_profiles')
            .select('user_id')
            .ilike('roll_no', rollNo)
            .maybeSingle();
          if (byRoll?.user_id) existingUserId = String(byRoll.user_id);
        }

        if (!existingUserId && !isStudent && employeeCode) {
          const { data: byEmp } = await adminClient
            .from('profiles')
            .select('id')
            .ilike('employee_code', employeeCode)
            .maybeSingle();
          if (byEmp?.id) existingUserId = String(byEmp.id);
        }

        if (existingUserId && duplicateMode === 'skip') {
          skippedCount += 1;
          continue;
        }

        const deptId = resolveDeptId(row.branch_code);
        const safeRoles = (row.roles ?? (isStudent ? ['student'] : ['faculty'])).filter((r) =>
          ALLOWED_ROLES.has(r)
        );
        const isHosteler = isStudent && row.residence_type === 'hosteler';
        const needsHostelMatch = isHosteler || safeRoles.includes('warden');
        const hostelResolved = resolveHostelId(row.hostel_name, gender, needsHostelMatch && isStudent);
        if (hostelResolved.error) {
          failedRows.push({ row: rowNum, email, message: hostelResolved.error });
          continue;
        }

        let userId = existingUserId;
        let isNew = false;

        if (!userId) {
          const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
            email,
            password: DEFAULT_TEMP_PASSWORD,
            email_confirm: true,
            user_metadata: { full_name: fullName },
          });
          if (createErr || !created.user) {
            failedRows.push({
              row: rowNum,
              email,
              message: createErr?.message ?? 'Could not create auth account.',
            });
            continue;
          }
          userId = created.user.id;
          authEmailToId.set(email, userId);
          isNew = true;
        }

        // Upsert profile metadata ONLY — NEVER touch passwords, attendance, or device sessions
        const profilePayload: Record<string, unknown> = {
          id: userId,
          full_name: fullName,
          phone: (isStudent ? row.parent_phone : row.phone) || null,
          is_active: true,
        };
        if (isNew) {
          profilePayload.email = email;
        }
        if (!isStudent && employeeCode) {
          profilePayload.employee_code = employeeCode;
        }

        const { error: profErr } = await adminClient.from('profiles').upsert(profilePayload, {
          onConflict: 'id',
        });
        if (profErr) {
          failedRows.push({ row: rowNum, email, message: profErr.message });
          continue;
        }

        if (isStudent && rollNo && deptId) {
          const semester = Math.min(8, Math.max(1, Number(row.semester ?? 1)));
          const section = String(row.section ?? 'A').trim().toUpperCase() || 'A';
          const classId = await ensureClassId(deptId, semester, section);

          const studentPayload: Record<string, unknown> = {
            user_id: userId,
            roll_no: rollNo,
            department_id: deptId,
            class_id: classId,
            semester,
            section,
            residence_type: isHosteler ? 'hosteler' : 'day_scholar',
            gender,
            hostel_id: isHosteler ? hostelResolved.hostelId : null,
            parent_phone: row.parent_phone || null,
          };
          // Explicitly set 'TBD' on new rows so DB default 'Examination Hall A / C-3' never collides with unique seat index
          if (isNew) {
            studentPayload.exam_hall = 'TBD';
            studentPayload.exam_seat = 'TBD';
          }

          const { error: stuErr } = await adminClient
            .from('student_profiles')
            .upsert(studentPayload, { onConflict: 'user_id' });
          if (stuErr) {
            failedRows.push({ row: rowNum, email, message: stuErr.message });
            continue;
          }
        }

        if (safeRoles.length > 0) {
          const roleRows = safeRoles.map((role) => ({
            user_id: userId,
            role,
            department_id:
              role === 'faculty' || role === 'hod' || role === 'class_incharge' ? deptId : null,
            class_id: null,
            hostel_id: role === 'warden' ? hostelResolved.hostelId : null,
            is_active: true,
          }));
          const { error: roleErr } = await adminClient.from('user_roles').upsert(roleRows, {
            onConflict: 'user_id,role,department_id,class_id,hostel_id',
            ignoreDuplicates: true,
          });
          if (roleErr) {
            failedRows.push({ row: rowNum, email, message: roleErr.message });
            continue;
          }
        }

        if (isNew) addedCount += 1;
        else updatedCount += 1;
      } catch (err) {
        failedRows.push({
          row: rowNum,
          email,
          message: err instanceof Error ? err.message : 'Unexpected import error.',
        });
      }
    }

    return jsonResponse(
      {
        addedCount,
        updatedCount,
        skippedCount,
        failedRows,
        defaultPassword: DEFAULT_TEMP_PASSWORD,
      },
      200
    );
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Unexpected server error during bulk import.',
      },
      500
    );
  }
});
