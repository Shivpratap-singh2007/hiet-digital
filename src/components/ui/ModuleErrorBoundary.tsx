import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { captureError } from '@/lib/errorTracker';
import { Button, Card } from '@/components/ui/Primitives';

interface Props {
  moduleName?: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  eventId: string;
}

/**
 * Isolated feature-level React Error Boundary so one crashing module
 * never brings down the entire navigation shell or Reels deck.
 */
export class ModuleErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, message: '', eventId: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Unexpected error rendering this module.',
      eventId: '',
    };
  }

  componentDidCatch(error: Error): void {
    const captured = captureError(error, 'boundary', { module: this.props.moduleName ?? 'module' });
    this.setState({ eventId: captured.id });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: '', eventId: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <Card className="p-6 max-w-md mx-auto my-6 border-red-200 space-y-3 text-center">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-red-50 border border-red-200 text-[#DC2626] flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-extrabold text-[#090D16]">
            {this.props.moduleName ? `${this.props.moduleName} paused` : 'Module temporarily unavailable'}
          </h3>
          <p className="text-xs text-[#475569]">{this.state.message}</p>
          {this.state.eventId && (
            <p className="font-mono text-[10px] text-[#475569]">Ref: {this.state.eventId}</p>
          )}
          <Button type="button" size="sm" variant="primary" onClick={this.handleRetry}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry Module
          </Button>
        </Card>
      );
    }

    return this.props.children;
  }
}
