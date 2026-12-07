import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        message = `${parsed.error} (${parsed.operationType || 'operation'}: ${parsed.path || 'data'})`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Al-Masih (AS) Website UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FBFBF8] dark:bg-[#0A1322] text-[#0F1B2E] dark:text-[#F1F4FA]">
          <div className="max-w-lg w-full p-6 rounded-xl border border-[#C9A227]/40 bg-white dark:bg-[#111E33] shadow-sm space-y-4">
            <div className="flex items-center gap-3 text-[#B8860B] dark:text-[#E7C86B]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold">تعذر عرض هذا القسم — View Error</h1>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F294A] text-white hover:bg-[#143461] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة التحميل / Reload</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
