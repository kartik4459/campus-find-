import { PageLayout } from '../layouts/AppLayout'
import { ReportList } from '../features/reports/ReportList'
import { CampusMap } from '../features/map/CampusMap'
import { ReportActions } from './Dashboard'

export function CampusDirectory() {
  return (
    <PageLayout
      title="Lost & Found Map"
      subtitle="Browse reported items and their last known locations on campus, or drop a pin for a found item."
      actions={<ReportActions />}
    >
      <div className="report-stack">
        <CampusMap />
        <ReportList />
      </div>
    </PageLayout>
  )
}
