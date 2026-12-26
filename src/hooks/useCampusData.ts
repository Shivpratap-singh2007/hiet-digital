import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { logger } from '@/lib/resilience';
import { campusService } from '@/services/campusService';

export const CAMPUS_QUERY_KEY = ['hiet-campus-snapshot'] as const;

const EXECUTIVE_REALTIME_ROLES = new Set(['md', 'principal', 'admin']);

let activeExecutiveChannel: RealtimeChannel | null = null;
const executiveListeners = new Set<() => void>();

function makeUniqueChannelName(prefix: string): string {
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${suffix}`;
}

function retainExecutiveRealtime(invalidate: () => void): () => void {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return () => {};

  executiveListeners.add(invalidate);

  if (!activeExecutiveChannel) {
    try {
      const channelName = makeUniqueChannelName('hiet-live-command-center');
      const notifyAll = () => {
        executiveListeners.forEach((fn) => fn());
      };
      const channel = client.channel(channelName);

      // Attach ALL postgres_changes listeners BEFORE calling subscribe()
      channel
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'student_zone_presence' },
          notifyAll
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'faculty_daily_presence' },
          notifyAll
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'canteen_orders' },
          notifyAll
        )
        .subscribe((status, err) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            logger.warn('realtime.subscription_degraded', {
              channelName,
              status,
              error: err?.message ?? null,
            });
          }
        });

      activeExecutiveChannel = channel;
    } catch (err) {
      logger.warn('realtime.subscription_init_failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      activeExecutiveChannel = null;
    }
  }

  return () => {
    executiveListeners.delete(invalidate);

    if (executiveListeners.size === 0 && activeExecutiveChannel) {
      const stale = activeExecutiveChannel;
      activeExecutiveChannel = null;
      try {
        void client.removeChannel(stale);
      } catch (err) {
        logger.warn('realtime.remove_channel_failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  };
}

export function useCampusSnapshot() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { activeRole } = useRole();

  useEffect(() => {
    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: CAMPUS_QUERY_KEY });
    };
    const unsubscribeLocal = campusService.subscribe(invalidate);

    const shouldSubscribeRealtime =
      isSupabaseConfigured &&
      Boolean(supabase) &&
      Boolean(user) &&
      !user?.isDemo &&
      EXECUTIVE_REALTIME_ROLES.has(activeRole);

    if (!shouldSubscribeRealtime) {
      return unsubscribeLocal;
    }

    const releaseRealtime = retainExecutiveRealtime(invalidate);

    return () => {
      unsubscribeLocal();
      releaseRealtime();
    };
  }, [queryClient, user, activeRole]);

  return useQuery({
    queryKey: CAMPUS_QUERY_KEY,
    queryFn: async () => campusService.getSnapshot(),
    staleTime: 1000 * 10,
  });
}

export function useStudentAttendanceSummary(studentUserId?: string) {
  return useQuery({
    queryKey: ['student-attendance', studentUserId ?? 'none'],
    queryFn: async () => {
      if (!studentUserId) return [];
      return campusService.getStudentAttendance(studentUserId);
    },
    enabled: Boolean(studentUserId),
  });
}
