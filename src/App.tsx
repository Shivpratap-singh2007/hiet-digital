import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/context/AuthContext';
import { RoleProvider } from '@/context/RoleContext';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AppRouter } from '@/routes/AppRouter';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected application error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-3 text-center">
            <h1 className="text-lg font-extrabold text-[#090D16]">HIET Campus Recovery</h1>
            <p className="text-xs text-[#475569]">{this.state.message}</p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  window.localStorage.removeItem('hiet_erp_v2_store');
                  window.localStorage.removeItem('hiet_erp_v3_store');
                  window.localStorage.removeItem('hiet_erp_v2_active_role_id');
                  window.location.href = '/login';
                }}
                className="px-4 py-2 rounded-xl bg-[#0A192F] text-white text-xs font-bold"
              >
                Reset Local Cache & Reload
              </button>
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
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RoleProvider>
            <ToastProvider>
              <AppRouter />
            </ToastProvider>
          </RoleProvider>
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
};

export default App;
