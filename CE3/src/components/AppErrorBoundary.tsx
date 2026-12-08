import { Component, type ReactNode } from 'react'
import { PageLayout } from '../layouts/PageLayout'
import { Button, ErrorState } from './ui'

export class AppErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="app-main">
        <PageLayout title="Workspace unavailable">
          <div className="report-stack">
            <ErrorState>CampusFind encountered an unexpected error.</ErrorState>
            <div className="report-actions">
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload workspace
              </Button>
            </div>
          </div>
        </PageLayout>
      </main>
    )
  }
}
