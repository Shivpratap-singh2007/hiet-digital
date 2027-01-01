import { calculateHaversineMeters } from '@/lib/haversine';
import { indexedDbStore } from '@/lib/indexedDbStore';
import { getIstDateString } from '@/lib/istDate';
import { IdempotencyStore } from '@/lib/resilience';
import { dispatchExternalNotificationAdapter } from '@/services/adapters/externalAdapters';
import { supabaseRepository } from '@/services/supabaseRepository';
import {
  type CampusStoreState,
  computeStudentSubjectsAttendance,
  createInitialStoreState,
} from '@/services/campusStore';
import type {
  BonusCategory,
  CanteenStatus,
  HostelRollCallEntry,
  HostelType,
  LeaveCategory,
  SubjectAttendanceSummary,
  UserAccount,
} from '@/types';

const STORE_KEY = 'hiet_erp_v3_store';

type StoreListener = () => void;
const listeners = new Set<StoreListener>();

let memoryStore: CampusStoreState | null = null;
let idbHydrationStarted = false;
let pendingPersistTimer: ReturnType<typeof setTimeout> | null = null;
let liveSessionActive = false;
let liveActorUserId: string | null = null;
const idempotencyStore = new IdempotencyStore();

function isValidStoreShape(value: unknown): value is CampusStoreState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CampusStoreState>;
  return (
    Array.isArray(v.accounts) &&
    Array.isArray(v.departments) &&
    Array.isArray(v.subjects) &&
    Array.isArray(v.campusZones) &&
    Array.isArray(v.attendanceSessions) &&
    Array.isArray(v.notices) &&
    Array.isArray(v.canteenOrders)
  );
}

function hydrateFromIndexedDbOnce(): void {
  if (idbHydrationStarted || typeof window === 'undefined' || !indexedDbStore.isSupported()) return;
  idbHydrationStarted = true;
  void indexedDbStore.get<unknown>(STORE_KEY).then((stored) => {
    if (isValidStoreShape(stored)) {
      memoryStore = stored;
      listeners.forEach((fn) => fn());
    }
  });
}

function loadStore(): CampusStoreState {
  if (memoryStore) return memoryStore;
  hydrateFromIndexedDbOnce();
  if (typeof window !== 'undefined') {
    try {
      const legacy = window.localStorage.getItem(STORE_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy) as unknown;
        if (isValidStoreShape(parsed)) {
          memoryStore = parsed;
          // Migrate large snapshot into IndexedDB asynchronously and free localStorage quota
          void indexedDbStore.set(STORE_KEY, parsed).then(() => {
            try {
              window.localStorage.removeItem(STORE_KEY);
            } catch {
              // Ignore
            }
          });
          return memoryStore;
        }
      }
    } catch {
      // Fallback to fresh seed
    }
  }
  memoryStore = createInitialStoreState();
  return memoryStore;
}

function scheduleAsyncPersist(snapshot: CampusStoreState): void {
  if (typeof window === 'undefined') return;
  if (pendingPersistTimer) clearTimeout(pendingPersistTimer);
  // Defer IndexedDB serialization off the interaction frame so UI stays silky smooth
  pendingPersistTimer = setTimeout(() => {
    pendingPersistTimer = null;
    void indexedDbStore.set(STORE_KEY, snapshot);
  }, 0);
}

function saveStore(next: CampusStoreState): void {
  memoryStore = next;
  scheduleAsyncPersist(next);
  listeners.forEach((fn) => fn());
}

export const campusService = {
  subscribe(listener: StoreListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  setLiveSession(active: boolean, userId: string | null = null): void {
    liveSessionActive = active && supabaseRepository.isAvailable();
    liveActorUserId = active ? userId : null;
  },

  isLiveSessionActive(): boolean {
    return liveSessionActive;
  },

  resetDemoStore(): void {
    saveStore(createInitialStoreState());
  },

  getSnapshot(): CampusStoreState {
    return loadStore();
  },

  getDemoAccounts(): UserAccount[] {
    return loadStore().accounts;
  },

  getStudentAttendance(studentUserId: string): SubjectAttendanceSummary[] {
    return computeStudentSubjectsAttendance(loadStore(), studentUserId);
  },

  /** Batched lookup eliminating N+1 recomputation across student rosters. */
  getAttendanceSummaryMap(studentUserIds: string[]): Record<string, SubjectAttendanceSummary[]> {
    const store = loadStore();
    const map: Record<string, SubjectAttendanceSummary[]> = {};
    for (const id of studentUserIds) {
      map[id] = computeStudentSubjectsAttendance(store, id);
    }
    return map;
  },

  rotateQrToken(sessionId: string): { token: string; expiresAtMs: number; rotationCount: number } {
    const store = loadStore();
    const prev = store.qrSecrets[sessionId];
    const token = `HIET-QR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const expiresAtMs = Date.now() + 12_000;
    const rotationCount = (prev?.rotationCount ?? 0) + 1;

    store.qrSecrets[sessionId] = {
      sessionId,
      previousToken: prev?.currentToken ?? null,
      currentToken: token,
      expiresAtMs,
      rotationCount,
    };
    saveStore({ ...store });
    return { token, expiresAtMs, rotationCount };
  },

  getActiveQrSecretForDisplay(sessionId: string): { token: string; expiresAtMs: number } | null {
    // Only invoked by session-owning faculty/HOD/Class Incharge QR Generator UI
    const sec = loadStore().qrSecrets[sessionId];
    if (!sec) return null;
    return { token: sec.currentToken, expiresAtMs: sec.expiresAtMs };
  },

  createAttendanceSession(params: {
    facultyUserId: string;
    facultyName: string;
    subjectId: string;
    classId: string;
    roomNo: string;
    originLat: number;
    originLng: number;
    maxRadiusMeters: number;
  }) {
    const store = loadStore();
    const subj = store.subjects.find((s) => s.id === params.subjectId) ?? store.subjects[0];
    const cls = store.classes.find((c) => c.id === params.classId) ?? store.classes[0];
    const id = `sess-${Date.now()}`;
    const token = `HIET-QR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const session = {
      id,
      facultyUserId: params.facultyUserId,
      facultyName: params.facultyName,
      subjectId: subj.id,
      subjectCode: subj.code,
      subjectName: subj.name,
      classId: cls.id,
      classLabel: `${cls.branchCode} Sem ${cls.semester} Sec ${cls.section}`,
      sessionDate: getIstDateString(),
      roomNo: params.roomNo,
      originLat: params.originLat,
      originLng: params.originLng,
      maxRadiusMeters: params.maxRadiusMeters,
      isActive: true,
      scannedStudentIds: [],
      createdAt: new Date().toISOString(),
    };

    store.attendanceSessions.unshift(session);
    store.qrSecrets[id] = {
      sessionId: id,
      currentToken: token,
      previousToken: null,
      expiresAtMs: Date.now() + 12_000,
      rotationCount: 1,
    };
    saveStore({ ...store });
    return session;
  },

  markQrAttendance(params: {
    sessionId: string;
    token: string;
    studentUserId: string;
    lat: number;
    lng: number;
    deviceId: string;
  }): { success: boolean; error?: string; distanceMeters?: number } {
    const store = loadStore();
    const session = store.attendanceSessions.find((s) => s.id === params.sessionId && s.isActive);
    if (!session) {
      return { success: false, error: 'Attendance session has ended or is invalid.' };
    }

    const student = store.accounts.find((a) => a.id === params.studentUserId);
    if (!student?.studentProfile) {
      return { success: false, error: 'Only enrolled students can scan classroom attendance.' };
    }

    if (student.studentProfile.classId !== session.classId) {
      return { success: false, error: 'You are not enrolled in this class session.' };
    }

    const secret = store.qrSecrets[session.id];
    const cleanToken = params.token.trim().toUpperCase();
    const tokenValid =
      secret &&
      secret.expiresAtMs >= Date.now() &&
      (secret.currentToken === cleanToken || secret.previousToken === cleanToken);

    if (!tokenValid) {
      return { success: false, error: 'QR token expired or invalid. Scan the live projector code.' };
    }

    const distance = calculateHaversineMeters(
      { lat: session.originLat, lng: session.originLng },
      { lat: params.lat, lng: params.lng }
    );

    if (distance > session.maxRadiusMeters) {
      return {
        success: false,
        error: `Outside classroom proximity (${distance}m > allowed ${session.maxRadiusMeters}m).`,
      };
    }

    if (student.boundDeviceId && student.boundDeviceId !== params.deviceId) {
      return {
        success: false,
        error: `Device locked (${student.boundDeviceId}). Ask Admin to reset your bound Device ID.`,
      };
    }

    const otherBoundOwner = store.accounts.find(
      (a) => a.id !== student.id && a.boundDeviceId === params.deviceId
    );
    if (otherBoundOwner) {
      return {
        success: false,
        error: `Anti-Proxy Block: Device ${params.deviceId} is already bound to another student account.`,
      };
    }

    if (session.scannedStudentIds.includes(params.studentUserId)) {
      return { success: false, error: 'Attendance already recorded for this session.' };
    }

    // Bind device on first scan
    if (!student.boundDeviceId) {
      student.boundDeviceId = params.deviceId;
    }

    session.scannedStudentIds.push(params.studentUserId);
    const key = `${params.studentUserId}:${session.subjectId}`;
    const existing = store.regularAttendanceByStudentSubject[key] ?? { total: 24, present: 20 };
    store.regularAttendanceByStudentSubject[key] = {
      total: existing.total + 1,
      present: existing.present + 1,
    };

    // Auto-update campus zone presence
    const acadZone = store.campusZones.find((z) => z.code === 'ACADEMIC_BLOCK') ?? store.campusZones[0];
    const idx = store.studentPresence.findIndex((p) => p.studentUserId === params.studentUserId);
    const presenceEntry = {
      studentUserId: params.studentUserId,
      studentName: student.fullName,
      rollNo: student.studentProfile.rollNo,
      zoneId: acadZone.id,
      zoneName: acadZone.name,
      onCampus: true,
      source: 'qr_scan' as const,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) store.studentPresence[idx] = presenceEntry;
    else store.studentPresence.push(presenceEntry);

    saveStore({ ...store });
    return { success: true, distanceMeters: distance };
  },

  awardBonusAttendance(params: {
    studentUserId: string;
    subjectId: string;
    lecturesAdded: number;
    category: BonusCategory;
    remarks: string;
    proofPath?: string;
    awardedByName: string;
  }) {
    const store = loadStore();
    const student = store.accounts.find((a) => a.id === params.studentUserId);
    const subject = store.subjects.find((s) => s.id === params.subjectId);
    if (!student?.studentProfile || !subject) {
      throw new Error('Invalid student or subject selection.');
    }

    store.bonusAttendance.unshift({
      id: `bon-${Date.now()}`,
      studentUserId: student.id,
      studentName: student.fullName,
      rollNo: student.studentProfile.rollNo,
      subjectId: subject.id,
      subjectCode: subject.code,
      semester: student.studentProfile.semester,
      lecturesAdded: params.lecturesAdded,
      category: params.category,
      remarks: params.remarks,
      proofPath: params.proofPath ?? null,
      awardedByName: params.awardedByName,
      createdAt: new Date().toISOString(),
    });
    saveStore({ ...store });
  },

  sendDefaulterNotice(params: {
    studentUserId: string;
    senderName: string;
    attendancePercentage: number;
  }) {
    const store = loadStore();
    const student = store.accounts.find((a) => a.id === params.studentUserId);
    if (!student?.studentProfile) return;

    const msg = `Attendance Compliance Alert: ${student.fullName} (${student.studentProfile.rollNo}) is at ${params.attendancePercentage}%, below the 75% HPTU exam threshold.`;
    store.notices.unshift({
      id: `not-def-${Date.now()}`,
      title: `Defaulter Warning: ${student.fullName}`,
      body: msg,
      audienceScope: 'personal',
      targetLabel: student.studentProfile.rollNo,
      isEmergency: false,
      publishedByName: params.senderName,
      createdAt: new Date().toISOString(),
    });

    store.deliveryLogs.unshift(
      dispatchExternalNotificationAdapter({
        channel: 'in_app',
        recipient: student.email,
        templateKey: 'low_attendance_notice',
        messagePreview: msg,
      }),
      dispatchExternalNotificationAdapter({
        channel: 'whatsapp_adapter',
        recipient: student.studentProfile.parentPhone,
        templateKey: 'parent_low_attendance_alert',
        messagePreview: msg,
      }),
      dispatchExternalNotificationAdapter({
        channel: 'sim_sms_adapter',
        recipient: student.studentProfile.parentPhone,
        templateKey: 'parent_low_attendance_sms_fallback',
        messagePreview: msg,
      })
    );

    saveStore({ ...store });
  },

  resetBoundDeviceId(studentUserId: string) {
    const store = loadStore();
    const target = store.accounts.find((a) => a.id === studentUserId);
    if (target) {
      target.boundDeviceId = null;
      saveStore({ ...store });
      if (liveSessionActive) {
        supabaseRepository.resetBoundDeviceIdLive(studentUserId).catch(() => {});
      }
    }
  },

  placeCanteenOrder(params: {
    userId: string;
    customerName: string;
    recessSlot: string;
    items: { itemId: string; name: string; qty: number; priceInr: number }[];
    idempotencyKey?: string;
  }) {
    const createOrder = () => {
      const store = loadStore();
      const totalInr = params.items.reduce((sum, i) => sum + i.priceInr * i.qty, 0);
      const existingNums = store.canteenOrders.map((o) => {
        const match = o.tokenCode.match(/(\d+)$/);
        return match ? Number(match[1]) : 1042;
      });
      const tokenNum = Math.max(1042, ...existingNums) + 1;
      const order = {
        id: `co-${Date.now()}`,
        tokenCode: `#CAN-${tokenNum}`,
        userId: params.userId,
        customerName: params.customerName,
        recessSlot: params.recessSlot,
        items: params.items,
        totalInr,
        status: 'placed' as CanteenStatus,
        createdAt: new Date().toISOString(),
      };
      store.canteenOrders.unshift(order);
      saveStore({ ...store });
      return order;
    };

    if (params.idempotencyKey) {
      return idempotencyStore.runOnce(params.idempotencyKey, createOrder).result;
    }
    return createOrder();
  },

  updateCanteenOrderStatus(orderId: string, status: CanteenStatus) {
    const store = loadStore();
    const order = store.canteenOrders.find((o) => o.id === orderId);
    if (order) {
      order.status = status;
      saveStore({ ...store });
    }
  },

  submitLeaveApplication(params: {
    studentUserId: string;
    category: LeaveCategory;
    fromDate: string;
    toDate: string;
    reason: string;
    medicalCertName?: string | null;
  }) {
    const store = loadStore();
    const student = store.accounts.find((a) => a.id === params.studentUserId);
    if (!student?.studentProfile) throw new Error('Student profile required.');

    store.leaves.unshift({
      id: `lv-${Date.now()}`,
      studentUserId: student.id,
      studentName: student.fullName,
      rollNo: student.studentProfile.rollNo,
      classId: student.studentProfile.classId,
      category: params.category,
      fromDate: params.fromDate,
      toDate: params.toDate,
      reason: params.reason,
      medicalCertName: params.medicalCertName ?? null,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    saveStore({ ...store });
  },

  reviewLeaveApplication(leaveId: string, status: 'approved' | 'rejected', remarks: string) {
    const store = loadStore();
    const lv = store.leaves.find((l) => l.id === leaveId);
    if (lv) {
      lv.status = status;
      lv.reviewRemarks = remarks;
      saveStore({ ...store });
    }
  },

  requestHostelOutpass(params: {
    studentUserId: string;
    destination: string;
    reason: string;
    departureAt: string;
    expectedReturnAt: string;
  }) {
    const store = loadStore();
    const student = store.accounts.find((a) => a.id === params.studentUserId);
    if (!student?.studentProfile) throw new Error('Student profile missing.');
    if (student.studentProfile.residenceType !== 'hosteler' || !student.studentProfile.hostelId) {
      throw new Error('Day Scholars cannot apply for Hostel Outpasses.');
    }

    const hostel = store.hostels.find((h) => h.id === student.studentProfile?.hostelId);
    if (!hostel) throw new Error('Assigned hostel not found.');

    store.hostelOutpasses.unshift({
      id: `ho-${Date.now()}`,
      hostelId: hostel.id,
      hostelType: hostel.hostelType,
      hostelName: hostel.name,
      studentUserId: student.id,
      studentName: student.fullName,
      rollNo: student.studentProfile.rollNo,
      roomNo: student.studentProfile.roomNo ?? 'N/A',
      destination: params.destination,
      reason: params.reason,
      departureAt: params.departureAt,
      expectedReturnAt: params.expectedReturnAt,
      status: 'pending',
      verificationToken: `HO-${student.studentProfile.rollNo.slice(-3)}-${Date.now().toString().slice(-4)}`,
      isOverdue: false,
      parentAlertSent: false,
    });
    saveStore({ ...store });
  },

  reviewHostelOutpass(params: {
    outpassId: string;
    wardenHostelId?: string | null;
    wardenHostelType?: HostelType | null;
    decision: 'approved' | 'rejected';
  }) {
    const store = loadStore();
    const outpass = store.hostelOutpasses.find((o) => o.id === params.outpassId);
    if (!outpass) throw new Error('Outpass record not found.');

    if (params.wardenHostelId && outpass.hostelId !== params.wardenHostelId) {
      throw new Error('Strict Hostel Isolation: You can only approve outpasses for your assigned hostel.');
    }
    if (params.wardenHostelType && outpass.hostelType !== params.wardenHostelType) {
      throw new Error('Strict Gender Hostel Isolation violated.');
    }

    outpass.status = params.decision;
    if (params.decision === 'approved') {
      outpass.parentAlertSent = true;
      const student = store.accounts.find((a) => a.id === outpass.studentUserId);
      if (student?.studentProfile) {
        store.deliveryLogs.unshift(
          dispatchExternalNotificationAdapter({
            channel: 'whatsapp_adapter',
            recipient: student.studentProfile.parentPhone,
            templateKey: 'hostel_outpass_approved',
            messagePreview: `HIET Hostel Alert: ${student.fullName} outpass to ${outpass.destination} approved.`,
          })
        );
      }
    }
    saveStore({ ...store });
  },

  updateHostelRollCall(params: {
    studentUserId: string;
    wardenHostelId?: string | null;
    shift: 'morning' | 'night';
    status: 'in_hostel' | 'out_pass' | 'on_leave' | 'absent';
  }) {
    const store = loadStore();
    const student = store.accounts.find((a) => a.id === params.studentUserId);
    if (!student?.studentProfile || student.studentProfile.residenceType !== 'hosteler') {
      throw new Error('Only residential hostelers are included in Hostel Roll Call.');
    }
    if (params.wardenHostelId && student.studentProfile.hostelId !== params.wardenHostelId) {
      throw new Error('Strict Hostel Isolation: Cannot modify roll call of another hostel.');
    }

    const hostel = store.hostels.find((h) => h.id === student.studentProfile?.hostelId);
    if (!hostel) return;

    const idx = store.hostelRollCall.findIndex(
      (r) => r.studentUserId === student.id && r.shift === params.shift
    );
    const entry: HostelRollCallEntry = {
      studentUserId: student.id,
      studentName: student.fullName,
      rollNo: student.studentProfile.rollNo,
      roomNo: student.studentProfile.roomNo ?? 'N/A',
      hostelId: hostel.id,
      hostelType: hostel.hostelType,
      shift: params.shift,
      status: params.status,
      updatedAt: 'Just now (IST)',
    };
    if (idx >= 0) store.hostelRollCall[idx] = entry;
    else store.hostelRollCall.unshift(entry);
    saveStore({ ...store });
  },

  submitComplaint(params: {
    isAnonymous: boolean;
    submittedBy: string;
    submittedByName: string;
    category: string;
    priority: 'low' | 'medium' | 'urgent';
    description: string;
    skipLiveSync?: boolean;
  }) {
    const store = loadStore();
    const record = {
      id: `cmp-${Date.now()}`,
      trackingCode: `GRV-2026-${Math.floor(100 + Math.random() * 899)}`,
      isAnonymous: params.isAnonymous,
      // Strict privacy invariant: anonymous complaints MUST store NULL identity
      submittedBy: params.isAnonymous ? null : params.submittedBy,
      submittedByName: params.isAnonymous ? null : params.submittedByName,
      category: params.category,
      priority: params.priority,
      description: params.description,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    store.complaints.unshift(record);
    saveStore({ ...store });
    if (!params.skipLiveSync && liveSessionActive && liveActorUserId) {
      supabaseRepository
        .submitComplaintLive({
          trackingCode: record.trackingCode,
          isAnonymous: params.isAnonymous,
          submittedBy: liveActorUserId,
          category: params.category,
          priority: params.priority,
          description: params.description,
        })
        .catch(() => {});
    }
    return record;
  },

  verifySecurityQrPass(params: { token: string; action: 'exit' | 'entry'; guardName: string }) {
    const store = loadStore();
    const clean = params.token.trim().toUpperCase();
    const gp = store.gatePasses.find((g) => g.verificationToken.toUpperCase() === clean);
    const ho = store.hostelOutpasses.find((h) => h.verificationToken.toUpperCase() === clean);

    if (gp) {
      const invalidExit = params.action === 'exit' && gp.status !== 'approved';
      const invalidEntry = params.action === 'entry' && gp.status !== 'checked_out';

      if (invalidExit || invalidEntry) {
        const reason =
          gp.status === 'checked_out' && params.action === 'exit'
            ? 'Duplicate exit blocked: pass already checked out.'
            : gp.status === 'approved' && params.action === 'entry'
            ? 'Cannot log return before exit scan.'
            : `Rejected gate pass in status "${gp.status}".`;
        store.checkpointLogs.unshift({
          id: `chk-${Date.now()}`,
          passToken: clean,
          subjectName: `${gp.studentName} (${gp.rollNo})`,
          action: 'rejected',
          guardName: params.guardName,
          notes: reason,
          createdAt: 'Just now (IST)',
        });
        saveStore({ ...store });
        return { valid: false, message: reason };
      }

      gp.status = params.action === 'exit' ? 'checked_out' : 'returned';
      store.checkpointLogs.unshift({
        id: `chk-${Date.now()}`,
        passToken: clean,
        subjectName: `${gp.studentName} (${gp.rollNo})`,
        action: params.action,
        guardName: params.guardName,
        notes: `Day Scholar Gate Pass ${params.action}`,
        createdAt: 'Just now (IST)',
      });
      saveStore({ ...store });
      return { valid: true, message: `${gp.studentName} verified for ${params.action.toUpperCase()}.` };
    }

    if (ho) {
      const invalidExit = params.action === 'exit' && ho.status !== 'approved';
      const invalidEntry = params.action === 'entry' && ho.status !== 'checked_out';

      if (invalidExit || invalidEntry) {
        const reason =
          ho.status === 'checked_out' && params.action === 'exit'
            ? 'Duplicate hostel exit blocked: already checked out.'
            : ho.status === 'approved' && params.action === 'entry'
            ? 'Cannot log hostel return before exit scan.'
            : `Rejected hostel outpass in status "${ho.status}".`;
        store.checkpointLogs.unshift({
          id: `chk-${Date.now()}`,
          passToken: clean,
          subjectName: `${ho.studentName} (${ho.rollNo})`,
          action: 'rejected',
          guardName: params.guardName,
          notes: reason,
          createdAt: 'Just now (IST)',
        });
        saveStore({ ...store });
        return { valid: false, message: reason };
      }

      ho.status = params.action === 'exit' ? 'checked_out' : 'returned';
      store.checkpointLogs.unshift({
        id: `chk-${Date.now()}`,
        passToken: clean,
        subjectName: `${ho.studentName} (${ho.rollNo})`,
        action: params.action,
        guardName: params.guardName,
        notes: `${ho.hostelName} Outpass ${params.action}`,
        createdAt: 'Just now (IST)',
      });
      saveStore({ ...store });
      return { valid: true, message: `${ho.studentName} (${ho.hostelName}) verified for ${params.action.toUpperCase()}.` };
    }

    store.checkpointLogs.unshift({
      id: `chk-${Date.now()}`,
      passToken: clean,
      subjectName: 'Unknown Token',
      action: 'rejected',
      guardName: params.guardName,
      notes: 'Unrecognized or forged QR token',
      createdAt: 'Just now',
    });
    saveStore({ ...store });
    return { valid: false, message: 'Token not found or expired.' };
  },

  publishNotice(params: {
    title: string;
    body: string;
    audienceScope: 'all' | 'department' | 'class' | 'hostel' | 'personal';
    targetLabel: string;
    isEmergency: boolean;
    expiresAt?: string;
    publishedByName: string;
    skipLiveSync?: boolean;
  }) {
    const store = loadStore();
    store.notices.unshift({
      id: `not-${Date.now()}`,
      title: params.title,
      body: params.body,
      audienceScope: params.audienceScope,
      targetLabel: params.targetLabel,
      isEmergency: params.isEmergency,
      expiresAt: params.expiresAt,
      publishedByName: params.publishedByName,
      createdAt: new Date().toISOString(),
    });
    saveStore({ ...store });
    if (!params.skipLiveSync && liveSessionActive) {
      supabaseRepository
        .publishNoticeLive({
          title: params.title,
          body: params.body,
          audienceScope: params.audienceScope,
          isEmergency: params.isEmergency,
          expiresAt: params.expiresAt,
          publishedByUserId: liveActorUserId ?? undefined,
        })
        .catch(() => {});
    }
  },

  updateZonePresence(studentUserId: string, zoneId: string) {
    const store = loadStore();
    const student = store.accounts.find((a) => a.id === studentUserId);
    const zone = store.campusZones.find((z) => z.id === zoneId);
    if (!student?.studentProfile || !zone) return;

    const idx = store.studentPresence.findIndex((p) => p.studentUserId === studentUserId);
    const entry = {
      studentUserId,
      studentName: student.fullName,
      rollNo: student.studentProfile.rollNo,
      zoneId: zone.id,
      zoneName: zone.name,
      onCampus: true,
      source: 'foreground_check' as const,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) store.studentPresence[idx] = entry;
    else store.studentPresence.push(entry);
    saveStore({ ...store });
    if (liveSessionActive) {
      supabaseRepository.updateZonePresenceLive(studentUserId, zoneId).catch(() => {});
    }
  },

  mutate(updater: (draft: CampusStoreState) => void) {
    const store = loadStore();
    updater(store);
    saveStore({ ...store });
  },
};
