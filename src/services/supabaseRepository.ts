import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { getIstDateString } from '@/lib/istDate';
import { appLoadShedder } from '@/lib/loadShedder';
import { toSupabaseRange } from '@/lib/pagination';
import { CircuitBreaker, InFlightDeduplicator, traceRequest, withRetryBackoff } from '@/lib/resilience';
import type { BonusCategory, LeaveCategory } from '@/types';

const upstreamBreaker = new CircuitBreaker(3, 15_000);
const inflightDeduper = new InFlightDeduplicator();
const DEFAULT_TIMEOUT_MS = 8000;

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export const supabaseRepository = {
  isAvailable(): boolean {
    return Boolean(isSupabaseConfigured && supabase);
  },

  getCircuitState() {
    return upstreamBreaker.getState();
  },

  async rotateQrTokenLive(sessionId: string): Promise<{ token: string; expiresAtMs: number }> {
    const client = requireClient();
    return appLoadShedder.run('critical', () =>
      upstreamBreaker.execute(() =>
        traceRequest(
          'rpc.rotate_qr_token',
          async () => {
            const { data, error } = await client.rpc('rotate_qr_token', { p_session_id: sessionId });
            if (error) throw error;
            const payload = data as { token?: string; expires_at?: string };
            return {
              token: String(payload.token ?? ''),
              expiresAtMs: payload.expires_at ? new Date(payload.expires_at).getTime() : Date.now() + 12_000,
            };
          },
          DEFAULT_TIMEOUT_MS
        )
      )
    );
  },

  async markQrAttendanceLive(params: {
    sessionId: string;
    token: string;
    lat: number;
    lng: number;
    deviceId: string;
  }): Promise<{ success: boolean; error?: string; distanceMeters?: number }> {
    const client = requireClient();
    try {
      return await appLoadShedder.run('critical', () =>
        upstreamBreaker.execute(() =>
          traceRequest(
            'rpc.mark_qr_attendance',
            async () => {
              const { data, error } = await client.rpc('mark_qr_attendance', {
                p_session_id: params.sessionId,
                p_token: params.token,
                p_lat: params.lat,
                p_lng: params.lng,
                p_device_id: params.deviceId,
              });
              if (error) return { success: false, error: error.message };
              const result = data as { success?: boolean; error?: string; distance_meters?: number };
              return {
                success: Boolean(result.success),
                error: result.error,
                distanceMeters: result.distance_meters,
              };
            },
            DEFAULT_TIMEOUT_MS
          )
        )
      );
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Attendance service temporarily unavailable.',
      };
    }
  },

  async resetBoundDeviceIdLive(studentUserId: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.rpc('admin_reset_device_id', {
      p_student_user_id: studentUserId,
    });
    if (error) throw error;
  },

  async awardBonusAttendanceLive(params: {
    studentUserId: string;
    subjectId: string;
    semester: number;
    lecturesAdded: number;
    category: BonusCategory;
    remarks: string;
    proofPath?: string | null;
    awardedByUserId: string;
  }): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('bonus_attendance').insert({
      student_user_id: params.studentUserId,
      subject_id: params.subjectId,
      semester: params.semester,
      lectures_added: params.lecturesAdded,
      category: params.category,
      remarks: params.remarks,
      proof_path: params.proofPath ?? null,
      awarded_by: params.awardedByUserId,
    });
    if (error) throw error;
  },

  async submitComplaintLive(params: {
    trackingCode: string;
    isAnonymous: boolean;
    submittedBy: string;
    category: string;
    priority: 'low' | 'medium' | 'urgent';
    description: string;
  }): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('complaints').insert({
      tracking_code: params.trackingCode,
      is_anonymous: params.isAnonymous,
      // Strict privacy invariant mirrored by Postgres trigger enforce_anonymous_complaint()
      submitted_by: params.isAnonymous ? null : params.submittedBy,
      category: params.category,
      priority: params.priority,
      description: params.description,
      status: 'open',
    });
    if (error) throw error;
  },

  async submitLeaveLive(params: {
    studentUserId: string;
    category: LeaveCategory;
    fromDate: string;
    toDate: string;
    reason: string;
    medicalCertPath?: string | null;
  }): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('leave_applications').insert({
      student_user_id: params.studentUserId,
      category: params.category,
      from_date: params.fromDate,
      to_date: params.toDate,
      reason: params.reason,
      medical_cert_path: params.medicalCertPath ?? null,
      status: 'pending',
    });
    if (error) throw error;
  },

  async requestHostelOutpassLive(params: {
    hostelId: string;
    studentUserId: string;
    destination: string;
    reason: string;
    departureAt: string;
    expectedReturnAt: string;
    verificationToken: string;
  }): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('hostel_outpasses').insert({
      hostel_id: params.hostelId,
      student_user_id: params.studentUserId,
      destination: params.destination,
      reason: params.reason,
      departure_at: params.departureAt,
      expected_return_at: params.expectedReturnAt,
      status: 'pending',
      verification_token: params.verificationToken,
    });
    if (error) throw error;
  },

  async publishNoticeLive(params: {
    title: string;
    body: string;
    audienceScope: 'all' | 'department' | 'class' | 'hostel' | 'personal';
    isEmergency: boolean;
    expiresAt?: string;
    publishedByUserId?: string;
  }): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('notices').insert({
      title: params.title,
      body: params.body,
      audience_scope: params.audienceScope,
      is_emergency: params.isEmergency,
      expires_at: params.expiresAt ?? null,
      published_by: params.publishedByUserId ?? null,
    });
    if (error) throw error;
  },

  async updateZonePresenceLive(studentUserId: string, zoneId: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('student_zone_presence').upsert({
      student_user_id: studentUserId,
      zone_id: zoneId,
      presence_date: getIstDateString(),
      on_campus: true,
      source: 'foreground_check',
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  },

  async fetchEffectiveAttendanceLive(studentUserId: string) {
    const client = requireClient();
    return upstreamBreaker.execute(() =>
      traceRequest(
        'view.effective_attendance',
        async () => {
          const { data, error } = await client
            .from('v_student_effective_attendance')
            .select('*')
            .eq('student_user_id', studentUserId);
          if (error) throw error;
          return data ?? [];
        },
        DEFAULT_TIMEOUT_MS
      )
    );
  },

  /** Paginated notices fetch using PostgREST range offsets. */
  async fetchNoticesPageLive(page: number = 1, pageSize: number = 10) {
    const client = requireClient();
    const { from, to } = toSupabaseRange(page, pageSize);
    return appLoadShedder.run('normal', () =>
      upstreamBreaker.execute(() =>
        traceRequest(
          'table.notices.page',
          async () => {
            const { data, count, error } = await client
              .from('notices')
              .select('*', { count: 'exact' })
              .order('created_at', { ascending: false })
              .range(from, to);
            if (error) throw error;
            return { items: data ?? [], totalItems: count ?? 0, page, pageSize };
          },
          DEFAULT_TIMEOUT_MS
        )
      )
    );
  },

  /** Paginated library catalog fetch using PostgREST range offsets. */
  async fetchLibraryBooksPageLive(page: number = 1, pageSize: number = 12) {
    const client = requireClient();
    const { from, to } = toSupabaseRange(page, pageSize);
    return upstreamBreaker.execute(() =>
      traceRequest(
        'table.library_books.page',
        async () => {
          const { data, count, error } = await client
            .from('library_books')
            .select('*', { count: 'exact' })
            .order('title')
            .range(from, to);
          if (error) throw error;
          return { items: data ?? [], totalItems: count ?? 0, page, pageSize };
        },
        DEFAULT_TIMEOUT_MS
      )
    );
  },

  /** Paginated security checkpoint audit logs fetch. */
  async fetchAuditLogsPageLive(page: number = 1, pageSize: number = 20) {
    const client = requireClient();
    const { from, to } = toSupabaseRange(page, pageSize);
    return upstreamBreaker.execute(() =>
      traceRequest(
        'table.gate_checkpoint_logs.page',
        async () => {
          const { data, count, error } = await client
            .from('gate_checkpoint_logs')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(from, to);
          if (error) throw error;
          return { items: data ?? [], totalItems: count ?? 0, page, pageSize };
        },
        DEFAULT_TIMEOUT_MS
      )
    );
  },

  /**
   * Batched roster + attendance lookup (2 queries total, eliminating N+1 loops).
   */
  async fetchRosterWithAttendanceLive(classId?: string) {
    const client = requireClient();
    return upstreamBreaker.execute(() =>
      traceRequest(
        'roster.batched_attendance',
        async () => {
          let query = client
            .from('student_profiles')
            .select(
              'user_id, roll_no, semester, section, class_id, profiles!student_profiles_user_id_fkey(full_name, email, bound_device_id)'
            )
            .order('roll_no');
          if (classId) {
            query = query.eq('class_id', classId);
          }

          const { data: roster, error: rosterError } = await query;
          if (rosterError) throw rosterError;
          const rows = roster ?? [];
          const studentIds = rows.map((r) => String(r.user_id));

          const attendanceByStudent = new Map<string, unknown[]>();
          if (studentIds.length > 0) {
            const { data: attRows, error: attError } = await client
              .from('v_student_effective_attendance')
              .select('*')
              .in('student_user_id', studentIds);
            if (attError) throw attError;
            for (const row of attRows ?? []) {
              const sid = String((row as { student_user_id?: string }).student_user_id ?? '');
              const bucket = attendanceByStudent.get(sid) ?? [];
              bucket.push(row);
              attendanceByStudent.set(sid, bucket);
            }
          }

          return rows.map((r) => ({
            ...r,
            attendance: attendanceByStudent.get(String(r.user_id)) ?? [],
          }));
        },
        DEFAULT_TIMEOUT_MS
      )
    );
  },

  async fetchReferenceTablesLive() {
    const client = requireClient();
    return appLoadShedder.run('background', () =>
      inflightDeduper.run('reference.bootstrap', () =>
        upstreamBreaker.execute(() =>
          withRetryBackoff(
            () =>
              traceRequest(
                'reference.bootstrap',
                async () => {
                  const [departments, hostels, zones, notices, books] = await Promise.all([
                    client.from('departments').select('*').order('code'),
                    client.from('hostels').select('*').order('code'),
                    client.from('campus_zones').select('*').order('name'),
                    client.from('notices').select('*').order('created_at', { ascending: false }).limit(50),
                    client.from('library_books').select('*').order('title').range(0, 49),
                  ]);
                  return {
                    departments: departments.data ?? [],
                    hostels: hostels.data ?? [],
                    zones: zones.data ?? [],
                    notices: notices.data ?? [],
                    books: books.data ?? [],
                  };
                },
                DEFAULT_TIMEOUT_MS
              ),
            { maxAttempts: 2, baseDelayMs: 200 }
          )
        )
      )
    );
  },
};
