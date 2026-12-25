import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="grid h-full place-content-center gap-4 text-center">
        <div>
          <h1 className="text-xl font-semibold">A interface parou de funcionar</h1>
          <p className="mt-2 text-muted">Recarregue para voltar ao início.</p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mx-auto rounded-lg bg-azure px-4 py-2 font-medium text-void"
        >
          Recarregar
        </button>
      </main>
    );
  }
}
