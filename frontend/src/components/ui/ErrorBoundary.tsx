import React from "react";

interface ErrorBoundaryProps {
  panelName: string;
  resetKey?: string | number;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[BriefReady ErrorBoundary: ${this.props.panelName}]`,
      error,
      info.componentStack
    );
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="panel border-[#ff5c5c]/50 border-l-[3px] border-l-[#ff5c5c] p-3 font-mono text-xs"
        >
          <div className="text-[11px] font-semibold text-[#ff5c5c]">
            {`RENDER ERROR in ${this.props.panelName}: ${this.state.error.message || "Unexpected rendering failure."}`}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
