import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { RefreshCw, ShieldCheck, PhoneCall, Cpu, MapPin } from 'lucide-react';
import { APP_META } from '@/config/constants';
import { formatIstClock, getIstDateString } from '@/lib/istDate';
import type { UserAccount } from '@/types';
import { Badge } from '@/components/ui/Primitives';

interface DigitalIdCard3DProps {
  account: UserAccount;
}

export const DigitalIdCard3D: React.FC<DigitalIdCard3DProps> = ({ account }) => {
  const [flipped, setFlipped] = useState(false);
  const [istClock, setIstClock] = useState(() => formatIstClock());
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const student = account.studentProfile;
  const idNumber = student?.rollNo ?? account.employeeCode ?? account.id.toUpperCase();
  const initials = account.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIstClock(formatIstClock());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const payload = JSON.stringify({
      inst: 'HIET-SHAHPUR',
      uid: account.id,
      ref: idNumber,
      date: getIstDateString(),
    });
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: { dark: '#090D16', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [account.id, idNumber]);

  return (
    <div className="w-full max-w-md mx-auto">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        className="perspective-1000 cursor-pointer select-none focus:outline-none"
        aria-label="Flip Digital Institutional ID Card"
      >
        <div
          className={`relative w-full min-h-[304px] sm:min-h-[268px] transition-transform duration-500 transform-style-3d ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* FRONT SIDE: Deep Institutional Navy + Subtle Crisp White Guilloche SVG */}
          <div className="backface-hidden absolute inset-0 rounded-2xl bg-[#0A192F] text-white border border-[#1D3B66] shadow-xl overflow-hidden p-4 sm:p-5 flex flex-col justify-between">
            {/* Guilloche SVG Watermark */}
            <svg
              className="absolute inset-0 w-full h-full opacity-[0.09] pointer-events-none"
              viewBox="0 0 400 260"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M-20,60 Q80,10 180,60 T380,60 T440,60"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
              <path
                d="M-20,90 Q80,40 180,90 T380,90 T440,90"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1"
              />
              <path
                d="M-20,120 Q80,70 180,120 T380,120 T440,120"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="0.9"
              />
              <path
                d="M-20,155 Q80,105 180,155 T380,155 T440,155"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1"
              />
              <path
                d="M-20,190 Q80,140 180,190 T380,190 T440,190"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
              <circle cx="330" cy="48" r="46" fill="none" stroke="#FFFFFF" strokeWidth="0.8" />
              <circle cx="330" cy="48" r="32" fill="none" stroke="#FFFFFF" strokeWidth="0.8" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-300">
                  {APP_META.name}
                </p>
                <p className="text-xs font-extrabold tracking-tight text-white mt-0.5">
                  {APP_META.institution}
                </p>
                <p className="text-[10px] text-slate-300">{APP_META.location}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 font-mono text-[10px] font-bold">
                  IST {istClock}
                </span>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-4 my-auto py-3">
              <div className="w-16 h-16 rounded-2xl bg-[#172A46] border-2 border-white/80 flex items-center justify-center font-extrabold text-xl tracking-tight shrink-0 shadow-inner">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-extrabold tracking-tight truncate">{account.fullName}</h3>
                <p className="font-mono text-xs text-slate-200 mt-0.5">{idNumber}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {student ? (
                    <>
                      <span className="keep-light px-2 py-0.5 rounded-md bg-white text-[#0A192F] text-[10px] font-extrabold">
                        {student.branchCode} • Sem {student.semester} {student.section}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-bold border border-white/20">
                        {student.residenceType === 'hosteler'
                          ? `${student.hostelName ?? 'Hostel'} • ${student.roomNo ?? ''}`
                          : 'Day Scholar'}
                      </span>
                    </>
                  ) : (
                    <span className="keep-light px-2 py-0.5 rounded-md bg-white text-[#0A192F] text-[10px] font-extrabold">
                      Institutional Staff Credential
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between pt-2.5 border-t border-white/15 text-[10px] text-slate-300">
              <span className="flex items-center gap-1 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Verified Digital Card
              </span>
              <span className="flex items-center gap-1 font-bold text-white">
                <RefreshCw className="w-3 h-3" /> Tap to flip
              </span>
            </div>
          </div>

          {/* BACK SIDE: Rich Black Frame + Server-Verified QR & Emergency Info */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 rounded-2xl bg-[#090D16] text-white border border-slate-800 shadow-xl overflow-hidden p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Gate & Library Verification Token
                </p>
                <p className="font-mono text-xs font-bold text-white mt-0.5">{idNumber}</p>
              </div>
              <Badge tone="safe">Active Credential</Badge>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 my-auto py-2">
              <div className="keep-light p-2 bg-white rounded-xl shrink-0 border-2 border-white">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Verification for ${account.fullName}`}
                    className="w-20 h-20 sm:w-24 sm:h-24 block"
                  />
                ) : (
                  <div className="w-20 h-20 sm:w-24 sm:h-24 bg-slate-100 animate-pulse rounded" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2 text-[11px]">
                <div className="flex items-start gap-2">
                  <PhoneCall className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-bold">Emergency Contact</p>
                    <p className="font-mono font-semibold text-white">
                      {student?.parentPhone || account.phone || '+91 94180 10000'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-bold">Bound Device</p>
                    <p className="font-mono text-[10px] text-slate-200 truncate">
                      {account.boundDeviceId ?? 'Unbound (binds on first scan)'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-300 leading-tight">{APP_META.university}</p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t border-slate-800 text-[10px] text-slate-400">
              <div className="flex items-center gap-2">
                <svg width="74" height="16" viewBox="0 0 74 16" aria-hidden="true" className="opacity-90">
                  {[2, 5, 9, 11, 16, 20, 22, 27, 30, 35, 39, 41, 46, 50, 52, 57, 62, 66, 70].map((x, idx) => (
                    <rect key={x} x={x} y="1" width={idx % 3 === 0 ? 2 : 1} height="14" fill="#FFFFFF" />
                  ))}
                </svg>
                <span className="hidden sm:inline">{APP_META.vendor}</span>
              </div>
              <span className="flex items-center gap-1 font-bold text-white">
                <RefreshCw className="w-3 h-3" /> Tap to flip front
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
