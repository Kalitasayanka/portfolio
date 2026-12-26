import { Component, type ReactNode } from 'react';

// Graphics and their lazy chunks are optional. A failed scene must leave the portfolio usable.
export class SceneBoundary extends Component<{
  children: ReactNode;
  onSupport: (ready: boolean) => void;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.warn('3D scene unavailable', error);
    this.props.onSupport(false);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
