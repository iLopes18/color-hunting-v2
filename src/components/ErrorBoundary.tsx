import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F4F1] text-[#18181B] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-zinc-200 rounded-xl p-8">
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Algo correu mal
            </h2>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              Não foi possível concluir a operação. Tenta novamente ou recarrega a página.
            </p>
            {this.state.message && (
              <p className="mt-4 text-xs font-mono text-zinc-500 bg-zinc-50 border border-zinc-200 rounded-lg p-3 break-words">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-6 px-4 py-2.5 text-sm font-medium bg-[#18181B] text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
