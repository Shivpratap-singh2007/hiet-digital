import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { campusService } from '@/services/campusService';

export const CAMPUS_QUERY_KEY = ['hiet-campus-snapshot'] as const;

export function useCampusSnapshot() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  useEffect(() => {
    const unsubscribeLocal = campusService.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: CAMPUS_QUERY_KEY });
    });

    // Skip Realtime WebSocket subscription during Demo Mode so unmigrated schemas never emit console errors
    if (!isSupabaseConfigured || !supabase || !user || user.isDemo) {
      return unsubscribeLocal;
    }

    const channel = supabase
      .channel('hiet-live-command-center')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'student_zone_presence' },
        () => queryClient.invalidateQueries({ queryKey: CAMPUS_QUERY_KEY })
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'faculty_daily_presence' },
        () => queryClient.invalidateQueries({ queryKey: CAMPUS_QUERY_KEY })
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'canteen_orders' },
        () => queryClient.invalidateQueries({ queryKey: CAMPUS_QUERY_KEY })
      )
      .subscribe();

    return () => {
      unsubscribeLocal();
      supabase?.removeChannel(channel);
    };
  }, [queryClient, user]);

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
