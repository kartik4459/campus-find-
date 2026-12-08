import { Link } from 'react-router-dom'
import { routes } from '../app/routes'
import { currentStudent } from '../app/session'
import { ReportList } from '../features/reports/ReportList'
import { PageLayout } from '../layouts/AppLayout'
import { ReportActions, SignInPrompt } from './Dashboard'

export function MyReports() {
  const user = currentStudent()
  return (
    <PageLayout
      title="My Reports"
      subtitle="View and manage all the lost and found items you've reported."
      actions={
        <div className="report-actions">
          <Link className="action action-ghost" to={routes.directory}>
            Explore All Reports
          </Link>
          <ReportActions />
        </div>
      }
    >
      {user ? <ReportList email={user.useremail} /> : <SignInPrompt />}
    </PageLayout>
  )
}
