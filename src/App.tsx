import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/context/AuthContext';
import { StepUpAuthProvider } from '@/context/StepUpAuthContext';
import { RoleProvider } from '@/context/RoleContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { UnsavedChangesProvider } from '@/context/UnsavedChangesContext';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AppRouter } from '@/routes/AppRouter';
import { getStartupEnvReport } from '@/config/envCheck';
import { syncFeatureFlagsFromSupabase } from '@/config/featureFlags';
import { captureError, initGlobalErrorTracking } from '@/lib/errorTracker';
import { clearCachesAndReload, isChunkLoadError } from '@/utils/lazyWithRetry';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; isChunkError: boolean; message: string; eventId: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, isChunkError: false, message: '', eventId: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      isChunkError: isChunkLoadError(error),
      message: error.message || 'Unexpected application error.',
      eventId: '',
    };
  }

  componentDidCatch(error: Error) {
    const captured = captureError(error, 'boundary');
    this.setState({ eventId: captured.id });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-3 text-center">
            <h1 className="text-lg font-extrabold text-[#090D16]">
              {this.state.isChunkError ? 'App Updated' : 'HIET Campus Recovery'}
            </h1>
            <p className="text-xs text-[#475569]">
              {this.state.isChunkError
                ? 'A newer version of HIET Digital Campus is available. Refresh to load the latest files.'
                : this.state.message}
            </p>
            {this.state.eventId && (
              <p className="font-mono text-[10px] text-[#475569]">Incident ID: {this.state.eventId}</p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {this.state.isChunkError ? (
                <button
                  type="button"
                  onClick={() => void clearCachesAndReload()}
                  className="px-4 py-2.5 rounded-xl bg-[#0A192F] text-white text-xs font-bold cursor-pointer"
                >
                  App updated — Refresh to load latest version
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    window.localStorage.removeItem('hiet_erp_v2_store');
                    window.localStorage.removeItem('hiet_erp_v3_store');
                    window.localStorage.removeItem('hiet_erp_v2_active_role_id');
                    window.location.href = '/login';
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0A192F] text-white text-xs font-bold cursor-pointer"
                >
                  Reset Local Cache &amp; Reload
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const App: React.FC = () => {
  const envReport = getStartupEnvReport();

  useEffect(() => {
    initGlobalErrorTracking();
    void syncFeatureFlagsFromSupabase();
  }, []);

  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          {envReport.status === 'error' && (
            <div
              role="alert"
              className="bg-[#DC2626] text-white px-4 py-2 text-center text-[11px] font-bold"
            >
              Configuration warning: {envReport.issues.filter((i) => i.severity === 'error').map((i) => i.message).join(' ')}
            </div>
          )}
          <AuthProvider>
            <StepUpAuthProvider>
              <RoleProvider>
                <ToastProvider>
                  <UnsavedChangesProvider>
                    <AppRouter />
                  </UnsavedChangesProvider>
                </ToastProvider>
              </RoleProvider>
            </StepUpAuthProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
};

export default App;
