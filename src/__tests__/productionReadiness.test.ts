import { beforeEach, describe, expect, it } from 'vitest';
import { isFeatureEnabled, setFeatureFlag } from '@/config/featureFlags';
import { captureError, getCapturedErrors } from '@/lib/errorTracker';
import { paginateArray, toSupabaseRange } from '@/lib/pagination';
import {
  CircuitBreaker,
  IdempotencyStore,
  InFlightDeduplicator,
  TimeoutError,
  createIdempotencyKey,
  logger,
  withRetryBackoff,
  withTimeout,
} from '@/lib/resilience';
import { GENERIC_AUTH_ERROR, validateSafeExternalUrl } from '@/lib/securityGuards';
import {
  buildFacultyStaffTemplateCsv,
  buildStudentTemplateCsv,
  parseFacultyStaffCsv,
  parseStudentImportCsv,
} from '@/lib/csvParser';
import { campusService } from '@/services/campusService';
import { formatIstSavedTime } from '@/components/ui/SaveActionBar';

describe('Core app reliability & security checks', () => {
  beforeEach(() => {
    campusService.resetDemoStore();
  });

  it('paginates lists and computes inclusive query ranges', () => {
    const source = Array.from({ length: 14 }, (_, i) => `item-${i + 1}`);
    const page2 = paginateArray(source, 2, 5);
    expect(page2.items).toEqual(['item-6', 'item-7', 'item-8', 'item-9', 'item-10']);
    expect(page2.totalPages).toBe(3);
    expect(toSupabaseRange(3, 12)).toEqual({ from: 24, to: 35 });
  });

  it('blocks unsafe URLs (SSRF) and keeps login errors generic', () => {
    expect(validateSafeExternalUrl('https://images.unsplash.com/photo-1').ok).toBe(true);
    expect(validateSafeExternalUrl('http://images.unsplash.com/photo-1').ok).toBe(false);
    expect(validateSafeExternalUrl('https://127.0.0.1/admin').ok).toBe(false);
    expect(validateSafeExternalUrl('https://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(GENERIC_AUTH_ERROR).not.toMatch(/not found|no account|wrong password/i);
  });

  it('handles timeouts, retries, in-flight deduplication, and circuit breaking', async () => {
    await expect(withTimeout(new Promise(() => {}), 25, 'slow')).rejects.toBeInstanceOf(TimeoutError);

    let tries = 0;
    const res = await withRetryBackoff(
      async () => {
        tries += 1;
        if (tries < 2) throw new Error('transient');
        return 'ok';
      },
      { maxAttempts: 2, baseDelayMs: 5, sleepFn: async () => {} }
    );
    expect(res).toBe('ok');

    const deduper = new InFlightDeduplicator();
    let calls = 0;
    const [a, b] = await Promise.all([
      deduper.run('k', async () => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 10));
        return 'shared';
      }),
      deduper.run('k', async () => {
        calls += 1;
        return 'dup';
      }),
    ]);
    expect(a).toBe('shared');
    expect(b).toBe('shared');
    expect(calls).toBe(1);

    let now = 0;
    const breaker = new CircuitBreaker(2, 5000, () => now);
    await expect(breaker.execute(() => Promise.reject(new Error('f1')))).rejects.toThrow();
    await expect(breaker.execute(() => Promise.reject(new Error('f2')))).rejects.toThrow();
    expect(breaker.getState()).toBe('OPEN');
    now = 6000;
    expect(await breaker.execute(() => Promise.resolve('up'))).toBe('up');
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('prevents duplicate orders/payments and redacts sensitive fields from logs', () => {
    const store = new IdempotencyStore();
    const key = createIdempotencyKey('payment');
    let runs = 0;
    const first = store.runOnce(key, () => { runs += 1; return 'RCP-1'; });
    const second = store.runOnce(key, () => { runs += 1; return 'RCP-2'; });
    expect(first.result).toBe('RCP-1');
    expect(second).toEqual({ deduplicated: true, result: 'RCP-1' });
    expect(runs).toBe(1);

    const log = logger.warn('auth.test', { userId: 'u-1', password: 'secret', token: 'jwt' });
    expect(log.meta?.password).toBe('[REDACTED]');
    expect(log.meta?.token).toBe('[REDACTED]');
  });

  it('captures runtime errors and safely toggles feature flags', async () => {
    const ev = captureError(new Error('Sample failure'), 'manual', { module: 'fees' });
    expect(ev.id).toMatch(/^err_/);
    expect(getCapturedErrors()[0]?.message).toBe('Sample failure');

    expect(isFeatureEnabled('canteen_preorder')).toBe(true);
    const toggle = await setFeatureFlag('canteen_preorder', false);
    if (toggle.ok) {
      expect(isFeatureEnabled('canteen_preorder')).toBe(false);
      await setFeatureFlag('canteen_preorder', true);
    } else {
      expect(isFeatureEnabled('canteen_preorder')).toBe(true);
    }
  });

  it('builds valid downloadable student CSV templates and parses quoted/invalid rows accurately', () => {
    const template = buildStudentTemplateCsv('ECE');
    const parsed = parseStudentImportCsv(template);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.valid).toHaveLength(2);
    expect(parsed.valid[0].branch_code).toBe('ECE');
    expect(parsed.valid[0].residence_type).toBe('hosteler');
    expect(parsed.valid[1].residence_type).toBe('day_scholar');

    const withQuotedAndBad = [
      'roll_no,full_name,email,branch_code,semester,section,residence_type,gender,parent_phone',
      'HIET-CSE-2026-099,"Sharma, Kabir",kabir@hiet.ac.in,CSE,2,A,hosteler,male,+91 94180 11111',
      'HIET-CSE-2026-100,Bad Email,not-an-email,CSE,9,A,hosteler,male,+91 94180 22222',
    ].join('\n');
    const res = parseStudentImportCsv(withQuotedAndBad);
    expect(res.valid).toHaveLength(1);
    expect(res.valid[0].full_name).toBe('Sharma, Kabir');
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].row).toBe(3);
  });

  it('parses multi-role Faculty & Staff CSV and enforces duplicate ID & Boys/Girls hostel isolation', () => {
    const hostels = [
      { id: 'hst-boys-b', code: 'BOYS-HOSTEL-B', name: 'Boys Hostel Block B', hostelType: 'boys' as const },
      { id: 'hst-girls-a', code: 'GIRLS-HOSTEL-A', name: 'Girls Hostel Block A', hostelType: 'girls' as const },
    ];
    const template = buildFacultyStaffTemplateCsv('CSE');
    const ok = parseFacultyStaffCsv(template, hostels);
    expect(ok.errors).toHaveLength(0);
    expect(ok.valid).toHaveLength(2);
    expect(ok.valid[0].roles).toEqual(['faculty', 'hod', 'warden']);
    expect(ok.valid[0].matched_hostel_id).toBe('hst-boys-b');
    expect(ok.valid[1].roles).toEqual(['security_guard']);

    const bad = [
      'employee_id,full_name,email,phone,gender,roles,branch_code,hostel_name,designation',
      'EMP-1,Semicolon User,u1@hiet.ac.in,+91 90000 00001,female,faculty;class_incharge,CSE,,Lecturer',
      'EMP-1,Duplicate ID,u2@hiet.ac.in,+91 90000 00002,male,faculty,CSE,,Lecturer',
      'EMP-3,Bad Role,u3@hiet.ac.in,+91 90000 00003,male,superboss,CSE,,Unknown',
      'EMP-4,Cross Gender,u4@hiet.ac.in,+91 90000 00004,male,warden,CSE,Girls Hostel Block A,Warden',
    ].join('\n');
    const checked = parseFacultyStaffCsv(bad, hostels);
    expect(checked.valid).toHaveLength(1);
    expect(checked.valid[0].roles).toEqual(['faculty', 'class_incharge']);
    expect(checked.errors).toHaveLength(3);
  });

  it('catches in-file duplicate roll_no and email rows cleanly before import', () => {
    const dupStudents = [
      'roll_no,full_name,email,branch_code,semester,section,residence_type,gender,parent_phone',
      'HIET24CSE001,Aarav Kumar,aarav@hiet.ac.in,CSE,1,A,day_scholar,male,+91 94180 11111',
      'HIET24CSE001,Aarav Dup,aarav2@hiet.ac.in,CSE,1,A,day_scholar,male,+91 94180 11112',
      'HIET24CSE002,Neha Verma,aarav@hiet.ac.in,CSE,1,A,day_scholar,female,+91 94180 11113',
    ].join('\n');
    const stuRes = parseStudentImportCsv(dupStudents);
    expect(stuRes.valid).toHaveLength(1);
    expect(stuRes.errors).toHaveLength(2);
    expect(stuRes.errors[0].message).toMatch(/Row 2 and Row 3 have duplicate roll_no/i);
    expect(stuRes.errors[1].message).toMatch(/Row 2 and Row 4 have duplicate email/i);
  });

  it('formats IST confirmation timestamps and returns anonymous complaint tracking codes safely', () => {
    const ts = formatIstSavedTime(new Date('2026-12-26T10:45:00Z'));
    expect(ts).toMatch(/IST$/);
    const saved = campusService.submitComplaint({
      isAnonymous: true,
      submittedBy: 'usr-std-aditya',
      submittedByName: 'Aditya Nanda',
      category: 'Infrastructure',
      priority: 'medium',
      description: 'Projector cable in room 204 is loose.',
    });
    expect(saved.trackingCode).toMatch(/^GRV-2026-/);
    expect(saved.submittedBy).toBeNull();
    expect(saved.submittedByName).toBeNull();
  });
});
