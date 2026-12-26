import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { RefreshCw, Radio, ShieldCheck, Users, MapPin } from 'lucide-react';
import { QR_CONFIG } from '@/config/constants';
import { campusService } from '@/services/campusService';
import type { AttendanceSession } from '@/types';
import { Badge, Button } from '@/components/ui/Primitives';

interface RotatingQrDisplayProps {
  session: AttendanceSession;
  scannedNames?: string[];
  onStopSession?: (sessionId: string) => void;
}

export const RotatingQrDisplay: React.FC<RotatingQrDisplayProps> = ({
  session,
  scannedNames = [],
  onStopSession,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(QR_CONFIG.rotationSeconds);
  const [token, setToken] = useState<string>(() => {
    const existing = campusService.getActiveQrSecretForDisplay(session.id);
    return existing?.token ?? '';
  });
  const [rotationCount, setRotationCount] = useState(1);
  const [qrImageUrl, setQrImageUrl] = useState('');

  // Ensure an initial secret exists after mount (never mutate store during render)
  useEffect(() => {
    if (!session.isActive) return;
    const existing = campusService.getActiveQrSecretForDisplay(session.id);
    if (!existing || existing.expiresAtMs <= Date.now()) {
      const rotated = campusService.rotateQrToken(session.id);
      setToken(rotated.token);
      setRotationCount(rotated.rotationCount);
      setSecondsLeft(QR_CONFIG.rotationSeconds);
    } else {
      setToken(existing.token);
    }
  }, [session.id, session.isActive]);

  // Countdown tick cleanly every second
  useEffect(() => {
    if (!session.isActive) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session.id, session.isActive]);

  // Rotate token safely in an effect when countdown reaches 0
  useEffect(() => {
    if (!session.isActive || secondsLeft > 0) return;
    const rotated = campusService.rotateQrToken(session.id);
    setToken(rotated.token);
    setRotationCount(rotated.rotationCount);
    setSecondsLeft(QR_CONFIG.rotationSeconds);
  }, [secondsLeft, session.id, session.isActive]);

  useEffect(() => {
    if (!token) return;
    const payload = JSON.stringify({
      sessionId: session.id,
      token,
    });
    QRCode.toDataURL(payload, {
      width: 280,
      margin: 2,
      color: { dark: '#090D16', light: '#FFFFFF' },
    })
      .then(setQrImageUrl)
      .catch(() => setQrImageUrl(''));
  }, [session.id, token]);

  const handleForceRotate = () => {
    const rotated = campusService.rotateQrToken(session.id);
    setToken(rotated.token);
    setRotationCount(rotated.rotationCount);
    setSecondsLeft(QR_CONFIG.rotationSeconds);
  };

  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = secondsLeft / QR_CONFIG.rotationSeconds;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div className="rounded-2xl bg-[#090D16] text-white border border-slate-800 p-5 sm:p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
              <Radio className="w-3 h-3 animate-pulse" />
              {session.isActive ? 'LIVE 7s ANTI-PROXY QR' : 'SESSION CLOSED'}
            </span>
            <span className="font-mono text-[11px] text-slate-400">Rot #{rotationCount}</span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold tracking-tight mt-1.5">
            {session.subjectCode} — {session.subjectName}
          </h3>
          <p className="text-xs text-slate-400">
            {session.classLabel} • Room {session.roomNo} • {session.sessionDate}
          </p>
        </div>

        {/* Circular 7-second SVG countdown */}
        <div className="flex items-center gap-3">
          <div className="relative w-14 h-14 flex items-center justify-center">
            <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r={radius} fill="none" stroke="#1E293B" strokeWidth="4" />
              <circle
                cx="28"
                cy="28"
                r={radius}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute font-mono text-sm font-extrabold text-white">{secondsLeft}s</span>
          </div>
        </div>
      </div>

      {/* High-contrast Pure White QR Focus Frame */}
      <div className="my-6 flex flex-col items-center justify-center">
        <div className="keep-light bg-white p-4 rounded-2xl border-4 border-white shadow-2xl">
          {qrImageUrl ? (
            <img
              src={qrImageUrl}
              alt={`Live attendance QR code ${token}`}
              className="w-56 h-56 sm:w-64 sm:h-64 block"
            />
          ) : (
            <div className="w-56 h-56 bg-slate-200 animate-pulse rounded-xl" />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="font-mono text-sm font-extrabold tracking-widest px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white">
            {token || 'Generating...'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleForceRotate}
            className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Rotate Now
          </Button>
        </div>
      </div>

      {/* Live Scanned Students Roster */}
      {scannedNames.length > 0 && (
        <div className="mb-4 rounded-xl bg-white/5 border border-white/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Verified Scans ({scannedNames.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {scannedNames.map((name) => (
              <span
                key={name}
                className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Live Telemetry & Guardrail Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-slate-800 text-xs">
        <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
          <Users className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">Verified Scans</p>
            <p className="font-mono font-extrabold text-sm text-white">
              {session.scannedStudentIds.length} students
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
          <MapPin className="w-4 h-4 text-white shrink-0" />
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">GPS Fence Radius</p>
            <p className="font-mono font-extrabold text-sm text-white">
              {session.maxRadiusMeters}m Haversine
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-white shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-bold">Device Lock</p>
              <Badge tone="neutral" className="mt-0.5 text-[10px]">
                1 Student / Phone
              </Badge>
            </div>
          </div>
          {onStopSession && session.isActive && (
            <Button type="button" variant="danger" size="sm" onClick={() => onStopSession(session.id)}>
              End
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
