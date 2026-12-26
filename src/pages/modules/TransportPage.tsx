import React, { useState } from 'react';
import { Bus, BellRing, CheckCircle2, MapPin, Radio, Send } from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import {
  dispatchExternalNotificationAdapter,
  getExternalAdapterStatuses,
} from '@/services/adapters/externalAdapters';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, Input, PageHeader, SkeletonBlock } from '@/components/ui/Primitives';

export const TransportPage: React.FC = () => {
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();
  const [minutesDraft, setMinutesDraft] = useState<Record<string, number>>({});

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const busAdapter = getExternalAdapterStatuses().find((a) => a.id === 'bus_gps');
  const busLogs = snapshot.deliveryLogs.filter((l) => l.templateKey.includes('bus'));

  const saveAlertRule = (routeId: string, minutes: number, enabled: boolean) => {
    const safeMinutes = Math.max(2, Math.min(30, Number.isFinite(minutes) ? minutes : 8));
    campusService.mutate((draft) => {
      const target = draft.busRoutes.find((r) => r.id === routeId);
      if (target) {
        target.arrivalAlertMinutes = safeMinutes;
        target.parentAlertsEnabled = enabled;
      }
    });
    pushToast('Arrival Alert Rule Saved', `Trigger set to ${safeMinutes} minutes before stop.`, 'success');
  };

  const handleAdvanceStop = (routeId: string) => {
    campusService.mutate((draft) => {
      const route = draft.busRoutes.find((r) => r.id === routeId);
      if (!route) return;
      const nextStopIdx = route.stops.findIndex((s) => !s.passed);
      if (nextStopIdx === -1) {
        route.stops.forEach((s, i) => {
          s.passed = i === 0;
        });
        route.etaMinutes = 18;
        route.distanceFromCampusKm = 9.5;
        return;
      }
      route.stops[nextStopIdx].passed = true;
      route.etaMinutes = Math.max(0, route.etaMinutes - 4);
      route.distanceFromCampusKm = Math.max(0, Math.round((route.distanceFromCampusKm - 2.1) * 10) / 10);
      route.lastTelemetryAt = new Date().toISOString();

      if (route.parentAlertsEnabled && route.etaMinutes <= route.arrivalAlertMinutes) {
        draft.deliveryLogs.unshift(
          dispatchExternalNotificationAdapter({
            channel: 'whatsapp_adapter',
            recipient: '+91 94180 99008',
            templateKey: 'bus_stop_arrival_alert',
            messagePreview: `Bus ${route.routeCode} approaching ${route.stops[nextStopIdx].name} — ETA ${route.etaMinutes} min.`,
          }),
          dispatchExternalNotificationAdapter({
            channel: 'sim_sms_adapter',
            recipient: '+91 94180 99008',
            templateKey: 'bus_stop_arrival_sms',
            messagePreview: `HIET Bus ${route.routeCode} ETA ${route.etaMinutes} min.`,
          })
        );
      }
    });
    pushToast('Telemetry Updated', 'Bus stop progress advanced & arrival rule evaluated.', 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="College Bus Live GPS & Stop Arrival Alerts"
        subtitle="Route tracking, speed, ETA, hardware GPS readiness & parent WhatsApp/SMS arrival logs"
        badge="Features 13 & 14"
        actions={
          <Badge tone={busAdapter?.status === 'configured_live' ? 'safe' : 'pending'}>
            <Radio className="w-3 h-3" /> Hardware GPS: {busAdapter?.statusLabel ?? 'Ready for API Key'}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {snapshot.busRoutes.map((route) => {
          const draftMins = minutesDraft[route.id] ?? route.arrivalAlertMinutes;
          return (
            <Card key={route.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="navy" className="font-mono">{route.routeCode}</Badge>
                    <Badge tone="safe">{route.etaMinutes} min ETA</Badge>
                  </div>
                  <h2 className="text-sm font-extrabold text-[#090D16] mt-2 flex items-center gap-1.5">
                    <Bus className="w-4 h-4 text-[#0A192F]" /> {route.routeName}
                  </h2>
                  <p className="text-[11px] text-[#475569] mt-0.5">
                    Driver: {route.driverName} ({route.driverPhone})
                  </p>
                </div>
                <div className="text-right font-mono text-[11px] text-[#090D16]">
                  <p className="font-extrabold">{route.speedKmh} km/h</p>
                  <p className="text-[#475569]">{route.distanceFromCampusKm} km away</p>
                </div>
              </div>

              <div className="space-y-2">
                {route.stops.map((stop) => (
                  <div
                    key={stop.name}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {stop.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                      ) : (
                        <MapPin className="w-4 h-4 text-[#0A192F]" />
                      )}
                      <span className={stop.passed ? 'text-[#475569] line-through' : 'font-bold text-[#090D16]'}>
                        {stop.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#475569]">{stop.scheduledTime}</span>
                  </div>
                ))}
              </div>

              {!isStudent && (
                <Button type="button" size="sm" variant="outline" onClick={() => handleAdvanceStop(route.id)}>
                  <Send className="w-3.5 h-3.5" /> Ping Next Stop Telemetry
                </Button>
              )}

              <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#090D16] flex items-center gap-1.5">
                    <BellRing className="w-3.5 h-3.5 text-[#0A192F]" /> Parent Arrival Trigger Rule
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#090D16]">
                    <input
                      type="checkbox"
                      checked={route.parentAlertsEnabled}
                      onChange={(e) => saveAlertRule(route.id, draftMins, e.target.checked)}
                    />
                    Alerts Enabled
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#475569]">Notify before arrival (mins):</span>
                  <Input
                    type="number"
                    min={2}
                    max={30}
                    value={draftMins}
                    onChange={(e) =>
                      setMinutesDraft((prev) => ({ ...prev, [route.id]: Number(e.target.value) }))
                    }
                    className="w-20 h-8 font-mono"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => saveAlertRule(route.id, draftMins, route.parentAlertsEnabled)}
                  >
                    Save Rule
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Bus Arrival Delivery Logs */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16]">
            Bus Stop Arrival Alert Delivery Logs
          </h2>
          <Badge tone="neutral">{busLogs.length} Events</Badge>
        </div>
        {busLogs.length === 0 ? (
          <p className="text-xs text-[#475569]">
            No arrival trigger alerts logged yet. Staff can click &ldquo;Ping Next Stop Telemetry&rdquo; to evaluate arrival alerts.
          </p>
        ) : (
          <div className="space-y-2">
            {busLogs.map((log) => (
              <div key={log.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#172A46]">
                    {log.channel} → {log.recipient}
                  </span>
                  <Badge tone={log.status === 'delivered' ? 'safe' : log.status === 'suppressed_duplicate' ? 'critical' : 'pending'}>
                    {log.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-[#475569] mt-1">{log.messagePreview}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
