import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { QrCode, Camera, MapPin, ShieldCheck, CheckCircle2, AlertTriangle, Smartphone } from 'lucide-react';
import { getOrCreateDeviceId } from '@/lib/deviceId';
import { campusService } from '@/services/campusService';
import type { AttendanceSession } from '@/types';
import { Badge, Button, Card, Input, Select } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

interface QrGpsScannerProps {
  activeSessions: AttendanceSession[];
  studentUserId: string;
  onSuccess?: () => void;
}

export const QrGpsScanner: React.FC<QrGpsScannerProps> = ({
  activeSessions,
  studentUserId,
  onSuccess,
}) => {
  const { pushToast } = useToast();
  const [selectedSessionId, setSelectedSessionId] = useState<string>(activeSessions[0]?.id ?? '');
  const [manualToken, setManualToken] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'locked' | 'simulated'>('idle');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [resultFeedback, setResultFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const deviceId = getOrCreateDeviceId();

  useEffect(() => {
    if (!selectedSessionId && activeSessions[0]) {
      setSelectedSessionId(activeSessions[0].id);
    }
  }, [activeSessions, selectedSessionId]);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const currentSession = activeSessions.find((s) => s.id === selectedSessionId) ?? activeSessions[0];

  const acquireGpsCoordinates = (): Promise<{ lat: number; lng: number }> => {
    setGpsStatus('locating');
    return new Promise((resolve) => {
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setCoords(point);
            setGpsStatus('locked');
            resolve(point);
          },
          () => {
            const fallback = {
              lat: currentSession?.originLat ?? 32.2191,
              lng: currentSession?.originLng ?? 76.1912,
            };
            setCoords(fallback);
            setGpsStatus('simulated');
            resolve(fallback);
          },
          { enableHighAccuracy: true, timeout: 4500 }
        );
      } else {
        const fallback = {
          lat: currentSession?.originLat ?? 32.2191,
          lng: currentSession?.originLng ?? 76.1912,
        };
        setCoords(fallback);
        setGpsStatus('simulated');
        resolve(fallback);
      }
    });
  };

  const applyDemoGps = (mode: 'inside' | 'outside') => {
    if (!currentSession) return;
    const point =
      mode === 'inside'
        ? { lat: currentSession.originLat + 0.00003, lng: currentSession.originLng + 0.00002 }
        : { lat: currentSession.originLat + 0.002, lng: currentSession.originLng + 0.002 };
    setCoords(point);
    setGpsStatus('simulated');
    pushToast(
      mode === 'inside' ? 'Classroom GPS Set (~4m)' : 'Out-of-Range GPS Set (>250m)',
      'Submit the live token to test Haversine verification.',
      'info'
    );
  };

  const submitScan = async (sessionId: string, token: string) => {
    const point = coords ?? (await acquireGpsCoordinates());
    const res = campusService.markQrAttendance({
      sessionId,
      token,
      studentUserId,
      lat: point.lat,
      lng: point.lng,
      deviceId,
    });

    if (res.success) {
      const msg = `Attendance marked within ${res.distanceMeters ?? 0}m GPS classroom fence.`;
      setResultFeedback({ ok: true, msg });
      setManualToken('');
      pushToast('Attendance Marked', msg, 'success');
      onSuccess?.();
    } else {
      const msg = res.error ?? 'Attendance rejected.';
      setResultFeedback({ ok: false, msg });
      pushToast('Verification Blocked', msg, 'error');
    }
  };

  const handleToggleCamera = async () => {
    if (cameraActive) {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      setCameraActive(false);
      return;
    }

    setCameraActive(true);
    try {
      const html5Qr = new Html5Qrcode('hiet-qr-reader-region');
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          try {
            const parsed = JSON.parse(decodedText) as { sessionId?: string; token?: string };
            if (parsed.sessionId && parsed.token) {
              await html5Qr.stop().catch(() => {});
              setCameraActive(false);
              await submitScan(parsed.sessionId, parsed.token);
            }
          } catch {
            if (selectedSessionId) {
              await html5Qr.stop().catch(() => {});
              setCameraActive(false);
              await submitScan(selectedSessionId, decodedText);
            }
          }
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      pushToast(
        'Camera Unavailable',
        'Use the projector QR token entry box below if camera permission is blocked.',
        'error'
      );
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0A192F] text-white flex items-center justify-center">
            <QrCode className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#090D16]">Anti-Proxy QR + GPS Check-In</h3>
            <p className="text-[11px] text-[#475569]">
              7s rotating QR + Haversine classroom check + single-device binding
            </p>
          </div>
        </div>
        <Badge tone="navy" className="font-mono">
          <Smartphone className="w-3 h-3" /> {deviceId.slice(0, 14)}...
        </Badge>
      </div>

      {activeSessions.length === 0 ? (
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs text-[#475569]">
          No live QR lecture session is open for your class right now. Wait for your faculty to launch QR check-in.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Active Lecture Session
              </label>
              <Select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
              >
                {activeSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subjectCode} • Room {s.roomNo} ({s.maxRadiusMeters}m)
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                GPS Proximity Status
              </label>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                onClick={() => acquireGpsCoordinates()}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#0A192F] shrink-0" />
                  {coords
                    ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                    : gpsStatus === 'locating'
                    ? 'Acquiring GPS...'
                    : 'Verify My Classroom GPS'}
                </span>
                <Badge tone={gpsStatus === 'locked' ? 'safe' : gpsStatus === 'simulated' ? 'pending' : 'neutral'}>
                  {gpsStatus === 'locked' ? 'Live GPS' : gpsStatus === 'simulated' ? 'Demo GPS' : 'Check'}
                </Badge>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-bold text-[#475569]">Proximity Test Helpers:</span>
            <button
              type="button"
              onClick={() => applyDemoGps('inside')}
              className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0A192F] font-semibold text-[#090D16]"
            >
              Simulate Inside Room (~4m)
            </button>
            <button
              type="button"
              onClick={() => applyDemoGps('outside')}
              className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#DC2626] font-semibold text-[#DC2626]"
            >
              Simulate Outside Fence (&gt;250m)
            </button>
          </div>

          <div id="hiet-qr-reader-region" className={cameraActive ? 'rounded-xl overflow-hidden border border-[#0A192F]' : 'hidden'} />

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Projector Rotating Token (fallback if camera disabled)
              </label>
              <Input
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value.toUpperCase())}
                placeholder="e.g. HIET-QR-7X92K"
                className="font-mono uppercase"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={handleToggleCamera}>
                <Camera className="w-4 h-4" />
                {cameraActive ? 'Stop Cam' : 'Scan Camera'}
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={!selectedSessionId || !manualToken.trim()}
                onClick={() => submitScan(selectedSessionId, manualToken)}
              >
                <ShieldCheck className="w-4 h-4" /> Mark Present
              </Button>
            </div>
          </div>

          {resultFeedback && (
            <div
              className={`rounded-xl p-3 border text-xs flex items-start gap-2 ${
                resultFeedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {resultFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              )}
              <span className="font-semibold">{resultFeedback.msg}</span>
            </div>
          )}
        </>
      )}
    </Card>
  );
};
