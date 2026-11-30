import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, Layers, Sparkles } from 'lucide-react'

const ROADMAP = [
  { phase: 'Phase 1', title: 'Login & appointments', status: 'Live now' },
  { phase: 'Phase 2', title: 'Masters — clients, services, staff, rates', status: 'Next' },
  { phase: 'Phase 3', title: 'Billing, accounting & GST', status: 'Planned' },
  { phase: 'Phase 4', title: 'Payroll, commissions & reports', status: 'Planned' },
]

export function ComingSoonPage() {
  const [params] = useSearchParams()
  const moduleName = params.get('module') ?? 'This module'

  return (
    <div className="soon">
      <div className="soon__card">
        <div className="soon__icon">
          <Layers size={22} />
        </div>
        <div className="eyebrow">Roadmap</div>
        <h1 className="soon__title">{moduleName} is on the build plan</h1>
        <p className="soon__text">
          Phase 1 delivers the sign-in experience and the multi-branch appointment calendar you
          are using now. {moduleName} is queued in the next delivery slice — the backend and
          navigation are already prepared for it.
        </p>

        <div className="soon__list">
          <span>
            <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
            Same design system
          </span>
          <span>Role-based access</span>
          <span>Excel · PDF · print ready</span>
        </div>

        <div style={{ width: '100%', marginTop: 12, display: 'grid', gap: 8 }}>
          {ROADMAP.map((entry) => (
            <div
              key={entry.phase}
              className="row"
              style={{
                justifyContent: 'space-between',
                padding: '9px 11px',
                border: '1px solid var(--line)',
                borderRadius: 9,
                background: entry.status === 'Live now' ? '#fbf6ec' : '#fffdfa',
                fontSize: 12,
              }}
            >
              <span style={{ color: 'var(--muted)' }}>{entry.phase}</span>
              <span style={{ flex: 1, marginLeft: 12, fontWeight: 500 }}>{entry.title}</span>
              <span
                className={`badge ${
                  entry.status === 'Live now'
                    ? 'badge--completed'
                    : entry.status === 'Next'
                      ? 'badge--gold'
                      : 'badge--muted'
                }`}
              >
                {entry.status}
              </span>
            </div>
          ))}
        </div>

        <Link to="/appointments" className="btn btn--primary" style={{ marginTop: 10 }}>
          <CalendarDays size={15} />
          Back to appointments
          <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  )
}
