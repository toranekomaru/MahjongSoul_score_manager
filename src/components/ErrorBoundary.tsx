import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || '表示中にエラーが発生しました。' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-2xl border border-rose-300/70 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 text-center space-y-3">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <AlertTriangle size={20} />
          </div>
          <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
            コンポーネントの描画中にエラーが発生しました
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 break-all">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400"
          >
            <RotateCcw size={13} /> 再試行
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}