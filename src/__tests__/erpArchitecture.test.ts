import { beforeEach, describe, expect, it } from 'vitest';
import { calculateHaversineMeters, isWithinAttendanceProximity } from '@/lib/haversine';
import { calculateClassesNeededFor75, computeEffectiveAttendance } from '@/lib/attendanceRisk';
import { calculateHptuPrediction } from '@/lib/hptuCalculator';
import { parseStudentImportCsv } from '@/lib/csvParser';
import { campusService } from '@/services/campusService';

describe('HIET Digital Campus ERP — Core Architecture & Guardrails', () => {
  beforeEach(() => {
    campusService.resetDemoStore();
  });

  it('computes Haversine classroom distance and clamps 10-30m GPS radius bounds', () => {
    const teacher = { lat: 32.2191, lng: 76.1912 };
    const closeStudent = { lat: 32.21915, lng: 76.19122 };
    const farStudent = { lat: 32.2205, lng: 76.1925 };

    expect(calculateHaversineMeters(teacher, closeStudent)).toBeLessThan(15);
    expect(isWithinAttendanceProximity(teacher, closeStudent, 15).allowed).toBe(true);
    expect(isWithinAttendanceProximity(teacher, farStudent, 15).allowed).toBe(false);
    expect(isWithinAttendanceProximity(teacher, closeStudent, 5).radiusMeters).toBe(10);
    expect(isWithinAttendanceProximity(teacher, closeStudent, 80).radiusMeters).toBe(30);
  });

  it('enforces 7s rotating QR token validity, GPS proximity, and single-device locking', () => {
    const { token } = campusService.rotateQrToken('sess-live-001');

    // Outside classroom proximity blocked
    const farAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token,
      studentUserId: 'usr-std-aditya',
      lat: 32.225,
      lng: 76.199,
      deviceId: 'DEV-ADITYA-01',
    });
    expect(farAttempt.success).toBe(false);
    expect(farAttempt.error).toContain('Outside classroom proximity');

    // Invalid token blocked
    const badTokenAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token: 'FORGED-TOKEN',
      studentUserId: 'usr-std-aditya',
      lat: 32.2191,
      lng: 76.1912,
      deviceId: 'DEV-ADITYA-01',
    });
    expect(badTokenAttempt.success).toBe(false);

    // Valid classroom check-in succeeds and locks device
    const validAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token,
      studentUserId: 'usr-std-aditya',
      lat: 32.21912,
      lng: 76.19121,
      deviceId: 'DEV-ADITYA-01',
    });
    expect(validAttempt.success).toBe(true);

    // Duplicate scan in same session blocked
    const dupAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token,
      studentUserId: 'usr-std-aditya',
      lat: 32.21912,
      lng: 76.19121,
      deviceId: 'DEV-ADITYA-01',
    });
    expect(dupAttempt.success).toBe(false);

    // Different device on existing locked student (Sahil) is blocked until Admin resets device
    const lockedAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token,
      studentUserId: 'usr-std-sahil',
      lat: 32.21912,
      lng: 76.19121,
      deviceId: 'DEV-OTHER-PHONE-22',
    });
    expect(lockedAttempt.success).toBe(false);
    expect(lockedAttempt.error).toContain('Device locked');

    // Resetting Sahil allows Sahil's own phone, NOT Aditya's already-bound device
    campusService.resetBoundDeviceId('usr-std-sahil');
    const sharedPhoneAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token,
      studentUserId: 'usr-std-sahil',
      lat: 32.21912,
      lng: 76.19121,
      deviceId: 'DEV-ADITYA-01',
    });
    expect(sharedPhoneAttempt.success).toBe(false);
    expect(sharedPhoneAttempt.error).toContain('already bound to another student');

    const unlockedAttempt = campusService.markQrAttendance({
      sessionId: 'sess-live-001',
      token,
      studentUserId: 'usr-std-sahil',
      lat: 32.21912,
      lng: 76.19121,
      deviceId: 'DEV-NEW-PHONE-01',
    });
    expect(unlockedAttempt.success).toBe(true);
  });

  it('stacks bonus attendance transparently without mutating regular attendance logs', () => {
    const before = computeEffectiveAttendance(20, 14, 0);
    expect(before.effectivePercentage).toBe(70);
    expect(before.riskTier).toBe('High');
    expect(calculateClassesNeededFor75(14, 20)).toBe(4);

    campusService.awardBonusAttendance({
      studentUserId: 'usr-std-sahil',
      subjectId: 'sub-btcs104',
      lecturesAdded: 4,
      category: 'ncc',
      remarks: 'Republic Day Parade NCC Duty',
      awardedByName: 'Dr. Anuj Sharma',
    });

    const summary = campusService.getStudentAttendance('usr-std-sahil');
    const btcs = summary.find((s) => s.subjectId === 'sub-btcs104')!;
    expect(btcs.regularPresent).toBe(14); // regular untouched
    expect(btcs.bonusLectures).toBe(4);
    expect(btcs.effectivePercentage).toBe(75);
  });

  it('enforces multi-role assignment and strict Day Scholar & Boys/Girls Hostel isolation', () => {
    const anuj = campusService.getDemoAccounts().find((a) => a.id === 'usr-faculty-anuj')!;
    expect(anuj.roles.map((r) => r.role)).toEqual(['faculty', 'hod', 'class_incharge', 'warden']);

    const md = campusService.getDemoAccounts().find((a) => a.id === 'usr-md-dushyant')!;
    const principal = campusService.getDemoAccounts().find((a) => a.id === 'usr-principal-arjun')!;
    expect(md.roles.map((r) => r.role)).toEqual(['md']);
    expect(principal.roles.map((r) => r.role)).toEqual(['principal', 'admin']);

    // Day scholar rejected from hostel outpass
    expect(() =>
      campusService.requestHostelOutpass({
        studentUserId: 'usr-std-simran',
        destination: 'Market',
        reason: 'Books',
        departureAt: '2026-12-27 10:00',
        expectedReturnAt: '2026-12-27 17:00',
      })
    ).toThrow(/Day Scholars/);

    // Boys Hostel Warden cannot approve Girls Hostel outpass or mark Girls roll call
    expect(() =>
      campusService.reviewHostelOutpass({
        outpassId: 'ho-girls-1',
        wardenHostelId: 'hst-boys-b',
        wardenHostelType: 'boys',
        decision: 'approved',
      })
    ).toThrow(/Isolation/);

    expect(() =>
      campusService.updateHostelRollCall({
        studentUserId: 'usr-std-priya',
        wardenHostelId: 'hst-boys-b',
        shift: 'night',
        status: 'in_hostel',
      })
    ).toThrow(/Isolation/);
  });

  it('guarantees zero identity leakage (submittedBy = null) on anonymous complaints', () => {
    campusService.submitComplaint({
      isAnonymous: true,
      submittedBy: 'usr-std-aditya',
      submittedByName: 'Aditya Nanda',
      category: 'Academic',
      priority: 'urgent',
      description: 'Projector flickering in Lab 2.',
    });

    const latest = campusService.getSnapshot().complaints[0];
    expect(latest.isAnonymous).toBe(true);
    expect(latest.submittedBy).toBeNull();
    expect(latest.submittedByName).toBeNull();
  });

  it('validates HPTU calculator, CSV import parser, Security QR, and Canteen tokens', () => {
    const hptu = calculateHptuPrediction({
      mst1: 24,
      mst1Max: 30,
      mst2: 24,
      mst2Max: 30,
      assignmentMarks: 9,
      assignmentMax: 10,
      attendanceMarks: 9,
      attendanceMax: 10,
      internalWeightMax: 40,
      externalMax: 60,
    });
    expect(hptu.isAdvisory).toBe(true);
    expect(hptu.internalScore).toBe(33);
    expect(hptu.neededForFirstDiv60).toBe(27);

    const csv = parseStudentImportCsv(
      `roll_no,full_name,email,branch_code,semester,section,residence_type,gender,parent_phone
HIET-CSE-2026-099,Kiran Thakur,kiran@hiet.ac.in,CSE,1,A,day_scholar,female,9418000011
BAD,X,not-an-email,CSE,99,A,day_scholar,male,0`
    );
    expect(csv.valid).toHaveLength(1);
    expect(csv.errors).toHaveLength(1);

    const badPass = campusService.verifySecurityQrPass({
      token: 'FAKE-999',
      action: 'exit',
      guardName: 'Ramesh Thakur',
    });
    expect(badPass.valid).toBe(false);

    const validPass = campusService.verifySecurityQrPass({
      token: 'GP-SIMRAN-2026',
      action: 'exit',
      guardName: 'Ramesh Thakur',
    });
    expect(validPass.valid).toBe(true);

    // Duplicate exit on already checked-out pass MUST be blocked
    const dupExitPass = campusService.verifySecurityQrPass({
      token: 'GP-SIMRAN-2026',
      action: 'exit',
      guardName: 'Ramesh Thakur',
    });
    expect(dupExitPass.valid).toBe(false);
    expect(dupExitPass.message).toContain('Duplicate exit blocked');

    // Return after exit succeeds; second return is rejected
    const validReturn = campusService.verifySecurityQrPass({
      token: 'GP-SIMRAN-2026',
      action: 'entry',
      guardName: 'Ramesh Thakur',
    });
    expect(validReturn.valid).toBe(true);

    const earlyEntryHostel = campusService.verifySecurityQrPass({
      token: 'HO-PRIYA-304',
      action: 'entry',
      guardName: 'Ramesh Thakur',
    });
    expect(earlyEntryHostel.valid).toBe(false);
    expect(campusService.getSnapshot().checkpointLogs[0].action).toBe('rejected');

    const order = campusService.placeCanteenOrder({
      userId: 'usr-std-aditya',
      customerName: 'Aditya Nanda',
      recessSlot: '01:00 PM – 01:45 PM (Lunch Recess)',
      items: [{ itemId: 'cm-1', name: 'Masala Chai', qty: 2, priceInr: 15 }],
    });
    expect(order.tokenCode.startsWith('#CAN-')).toBe(true);
    expect(order.totalInr).toBe(30);

    // Every seeded subject has syllabus units and every seeded student has fee & no-dues records
    const snap = campusService.getSnapshot();
    for (const sub of snap.subjects) {
      expect(snap.syllabusUnits.some((u) => u.subjectId === sub.id)).toBe(true);
    }
    for (const stu of snap.accounts.filter((a) => a.studentProfile)) {
      expect(snap.feesByStudent[stu.id]).toBeDefined();
      expect(snap.noDuesByStudent[stu.id]).toHaveLength(5);
    }
  });
});
