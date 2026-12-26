import React from 'react';
import { Printer, ShieldCheck, Smartphone } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { DigitalIdCard3D } from '@/components/widgets/DigitalIdCard3D';
import { Badge, Button, Card, ErrorState, PageHeader } from '@/components/ui/Primitives';

export const IdCardPage: React.FC = () => {
  const { user } = useAuth();

  if (!user) {
    return <ErrorState message="Sign in to view your Institutional Digital ID." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Dynamic Digital ID Card"
        subtitle="3D interactive Navy & Black institutional credential with live IST clock and verification QR"
        badge="Feature 01"
        actions={
          <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" /> Print Credential
          </Button>
        }
      />

      <div className="py-2">
        <DigitalIdCard3D account={user} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto">
        <Card className="p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0A192F] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-[#090D16]">Anti-Screenshot IST Live Watermark</h3>
            <p className="text-[11px] text-[#475569] mt-0.5">
              Security staff verify identity against the ticking Asia/Kolkata IST clock and guilloche watermark.
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#090D16] text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-extrabold text-[#090D16]">Hardware Device Lock</h3>
              <Badge tone={user.boundDeviceId ? 'safe' : 'neutral'}>
                {user.boundDeviceId ? 'Bound' : 'Unbound'}
              </Badge>
            </div>
            <p className="font-mono text-[11px] text-[#475569] mt-0.5">
              {user.boundDeviceId ?? 'Will bind automatically on your first classroom QR scan.'}
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
};
