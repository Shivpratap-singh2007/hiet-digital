import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { ShieldCheck, QrCode, Car, Camera } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { paginateArray } from '@/lib/pagination';
import { campusService } from '@/services/campusService';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const SecurityGatePage: React.FC = () => {
  const { user } = useAuth();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [tokenInput, setTokenInput] = useState('GP-SIMRAN-2026');
  const [gateAction, setGateAction] = useState<'exit' | 'entry'>('exit');
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const [visitorName, setVisitorName] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [visitorNotes, setVisitorNotes] = useState('');
  const [page, setPage] = useState(1);
  const isPreviewMode = Boolean(user?.isDemo);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const pagedLogs = paginateArray(snapshot.checkpointLogs, page, 6);

  const runVerification = (tokenValue: string) => {
    const res = campusService.verifySecurityQrPass({
      token: tokenValue,
      action: gateAction,
      guardName: user.fullName,
    });
    if (res.valid) {
      pushToast('Gate Pass Verified', res.message, 'success');
    } else {
      pushToast('Gate Pass Rejected', res.message, 'error');
    }
  };

  const handleVerifyToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    runVerification(tokenInput);
  };

  const toggleCamera = async () => {
    if (cameraActive) {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      setCameraActive(false);
      return;
    }

    setCameraActive(true);
    try {
      const qr = new Html5Qrcode('hiet-gate-scanner-region');
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decoded) => {
          setTokenInput(decoded.toUpperCase());
          await qr.stop().catch(() => {});
          setCameraActive(false);
          runVerification(decoded);
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      pushToast('Camera Unavailable', 'Use the manual QR pass token field.', 'error');
    }
  };

  const handleLogVisitor = (): SaveResult => {
    if (!visitorName.trim()) {
      return { ok: false, error: 'Please enter the visitor or parent name.' };
    }
    const loggedName = visitorName.trim();
    campusService.mutate((draft) => {
      draft.checkpointLogs.unshift({
        id: `chk-${Date.now()}`,
        subjectName: loggedName,
        action: 'visitor_in',
        vehicleNo: vehicleNo.trim() || undefined,
        guardName: user.fullName,
        notes: visitorNotes.trim() || 'Campus visitor checked in at Main Gate',
        createdAt: 'Just now (IST)',
      });
    });
    setVisitorName('');
    setVehicleNo('');
    setVisitorNotes('');
    return { ok: true, message: `Checkpoint Saved: ${loggedName}` };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Guard Real-Time Checkpoint Audit Terminal"
        subtitle="Scan & verify Day Scholar / Hostel QR passes (blocks duplicates & early returns) and log visitors"
        badge="Feature 31"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#0A192F]" /> Verify Gate / Hostel QR Token
            </h2>
            <Button type="button" size="sm" variant="outline" onClick={toggleCamera}>
              <Camera className="w-3.5 h-3.5" /> {cameraActive ? 'Stop Cam' : 'Scan Camera'}
            </Button>
          </div>
          <div id="hiet-gate-scanner-region" className={cameraActive ? 'rounded-xl overflow-hidden border border-[#0A192F]' : 'hidden'} />
          <form onSubmit={handleVerifyToken} className="space-y-3">
            <Input
              name="qr-token"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
              placeholder="Enter QR token (e.g. GP-SIMRAN-2026 or HO-PRIYA-304)"
              className="font-mono uppercase"
              required
            />
            <div className="flex gap-3">
              <Select
                value={gateAction}
                onChange={(e) => setGateAction(e.target.value as 'exit' | 'entry')}
              >
                <option value="exit">Record EXIT from Campus</option>
                <option value="entry">Record ENTRY / Return to Campus</option>
              </Select>
              <Button type="submit" variant="dark" className="shrink-0">
                <ShieldCheck className="w-4 h-4" /> Verify QR
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5 flex items-center gap-1.5">
            <Car className="w-4 h-4 text-[#0A192F]" /> Visitor & Vehicle Gate Registry
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                name="visitor-name"
                autoComplete="name"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="Visitor / Parent Name"
                required
              />
              <Input
                name="vehicle-number"
                autoComplete="off"
                autoCapitalize="characters"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                placeholder="Vehicle No (HP-38-XXXX)"
                className="font-mono uppercase"
              />
            </div>
            <Input
              value={visitorNotes}
              onChange={(e) => setVisitorNotes(e.target.value)}
              placeholder="Visiting Purpose / Host Office"
            />
            <SaveActionBar
              guardKey="security-visitor"
              label="Save Checkpoint Entry"
              isDirty={Boolean(visitorName.trim() || vehicleNo.trim() || visitorNotes.trim())}
              disabled={!visitorName.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleLogVisitor}
            />
          </div>
        </Card>
      </div>

      {/* Audit Feed */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
          Checkpoint Movement Audit Log
        </h2>
        <div className="space-y-2">
          {pagedLogs.items.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-extrabold text-[#090D16]">
                  {log.subjectName}{' '}
                  {log.passToken && <span className="font-mono text-[#172A46]">[{log.passToken}]</span>}
                </p>
                <p className="text-[11px] text-[#475569]">
                  {log.notes} {log.vehicleNo ? `• Vehicle ${log.vehicleNo}` : ''} • Guard: {log.guardName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    log.action === 'rejected'
                      ? 'critical'
                      : log.action === 'visitor_in'
                      ? 'pending'
                      : 'safe'
                  }
                >
                  {log.action.toUpperCase()}
                </Badge>
                <span className="font-mono text-[10px] text-[#475569]">{log.createdAt}</span>
              </div>
            </div>
          ))}
        </div>
        <PaginationBar
          page={pagedLogs.page}
          totalPages={pagedLogs.totalPages}
          totalItems={pagedLogs.totalItems}
          onPageChange={setPage}
        />
      </Card>
    </div>
  );
};
