import { createTraceparent, logger } from '@/lib/resilience';

export interface CapturedErrorEvent {
  id: string;
  timestamp: string;
  message: string;
  stack?: string;
  route: string;
  traceId: string;
  source: 'boundary' | 'window_error' | 'unhandled_rejection' | 'manual';
}

const errorBuffer: CapturedErrorEvent[] = [];
const ENDPOINT = import.meta.env?.VITE_ERROR_TRACKING_ENDPOINT as string | undefined;

let initialized = false;

export function captureError(
  error: unknown,
  source: CapturedErrorEvent['source'] = 'manual',
  context?: Record<string, unknown>
): CapturedErrorEvent {
  const { traceId } = createTraceparent();
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  const route = typeof window !== 'undefined' ? window.location.pathname : 'server';

  const event: CapturedErrorEvent = {
    id: `err_${traceId.slice(0, 12)}`,
    timestamp: new Date().toISOString(),
    message,
    stack,
    route,
    traceId,
    source,
  };

  errorBuffer.unshift(event);
  if (errorBuffer.length > 50) errorBuffer.pop();

  logger.error('app.error_captured', { source, route, message, ...context }, traceId);

  // Forward to Sentry-compatible / custom collector endpoint when configured via env
  if (ENDPOINT && typeof fetch === 'function') {
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...event, context }),
      keepalive: true,
    }).catch(() => undefined);
  }

  return event;
}

export function getCapturedErrors(): CapturedErrorEvent[] {
  return [...errorBuffer];
}

export function initGlobalErrorTracking(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', (ev) => {
    captureError(ev.error ?? ev.message, 'window_error', {
      filename: ev.filename,
      lineno: ev.lineno,
    });
  });

  window.addEventListener('unhandledrejection', (ev) => {
    captureError(ev.reason, 'unhandled_rejection');
  });
}
