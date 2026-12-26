'use client';

import React from 'react';
import { useUIStore } from '../stores/uiStore';

interface Props {
  label: string;
  children: React.ReactNode;
}

/**
 * Keeps a failed GLB load from taking down the whole R3F canvas.
 * Logs the real error to the console so it can be read in devtools.
 */
export class ModelErrorBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    // eslint-disable-next-line no-console
    console.error(`[ModelErrorBoundary] model "${this.props.label}" failed to load`, error);
    useUIStore.setState({ modelLoadError: this.props.label });
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
