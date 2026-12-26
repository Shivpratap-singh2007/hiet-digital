import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';
import { cn } from '@/lib/cn';

interface QrCodeCardProps {
  value: string;
  label?: string;
  size?: number;
  className?: string;
}

export const QrCodeCard: React.FC<QrCodeCardProps> = ({
  value,
  label,
  size = 128,
  className,
}) => {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: '#090D16', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div
      className={cn(
        'keep-light inline-flex flex-col items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-xl p-2.5 shadow-sm',
        className
      )}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label ? `QR code for ${label}` : `QR code ${value}`}
          width={size}
          height={size}
          className="block rounded"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="rounded bg-[#F8FAFC] flex items-center justify-center text-slate-400"
        >
          <QrCode className="w-6 h-6 animate-pulse" />
        </div>
      )}
      {label && (
        <span className="font-mono text-[10px] font-bold text-[#0A192F] text-center">
          {label}
        </span>
      )}
    </div>
  );
};
