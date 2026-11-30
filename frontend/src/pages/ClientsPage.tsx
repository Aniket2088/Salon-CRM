import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ChevronDown,
  CircleDollarSign,
  Download,
  FileText,
  Repeat,
  Search,
  UserCheck,
  Users,
} from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useWorkspace } from '../lib/workspace'
import { useToast } from '../lib/toast'
import { useClickAway } from '../lib/useClickAway'
import { formatShortDate, money, plural } from '../lib/format'
import { Avatar, EmptyState, Spinner } from '../components/ui'
import { ClientDrawer } from '../features/clients/ClientDrawer'
import { exportClientsCsv, exportClientsPdf } from '../features/clients/exports'
import type { ClientSummary } from '../features/clients/types'
import '../features/clients/clients.css'

const PAGE_SIZE = 25

export function ClientsPage() {
  const { branch, branchId, loading: branchesLoading } = useWorkspace()
  const { push } = useToast()

  const [clients, setClients] = useState<ClientSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<ClientSummary | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const exportRef = useRef<HTMLDivElement>(null)
  const loadSequence = useRef(0)
  useClickAway(exportRef, () => setExportOpen(false), exportOpen)

  const load = useCallback(async () => {
    if (!branchId) return
    const sequence = ++loadSequence.current
    setLoading(true)
    setLoadError(null)
    // Never leave another branch's clients on screen while the new list loads.
    setClients([])
    try {
      const data = await api<ClientSummary[]>(`/api/clients?branchId=${branchId}`)
      if (sequence === loadSequence.current) setClients(data)
    } catch (error) {
      if (sequence !== loadSequence.current) return
      setLoadError(error instanceof ApiError ? error.message : 'Could not load clients.')
    } finally {
      if (sequence === loadSequence.current) setLoading(false)
    }
  }, [branchId])

  useEffect(() => {
    setSelected(null)
    setQuery('')
    setPage(0)
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return clients
    return clients.filter((client) =>
      [client.fullName, client.mobile, client.email ?? ''].some((value) =>
        value.toLowerCase().includes(term),
      ),
    )
  }, [clients, query])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const visited = clients.filter((client) => client.completedVisits > 0).length
  const repeat = clients.filter((client) => client.completedVisits > 1).length
  const revenue = clients.reduce((sum, client) => sum + Number(client.totalSpent), 0)

  if (branchesLoading || !branch) {
    return (
      <div className="cal-empty" style={{ minHeight: '50vh' }}>
        <Spinner dark />
        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Loading your workspace…</span>
      </div>
    )
  }

  const exportList = async (kind: 'csv' | 'pdf') => {
    setExportOpen(false)
    try {
      if (kind === 'csv') exportClientsCsv(filtered, branch.code)
      else await exportClientsPdf(filtered, branch.name, branch.code)
      push(`${plural(filtered.length, 'client')} exported.`, 'success')
    } catch {
      push('The export could not be created.', 'error')
    }
  }

  const stats = [
    { icon: Users, tone: '', value: clients.length, label: 'Clients', meta: 'Registered at this branch' },
    { icon: UserCheck, tone: ' stat__icon--green', value: visited, label: 'Visited', meta: 'With a completed visit' },
    { icon: Repeat, tone: ' stat__icon--blue', value: repeat, label: 'Repeat', meta: 'Two or more visits' },
    { icon: CircleDollarSign, tone: '', value: money(revenue), label: 'Client revenue', meta: 'Completed visits' },
  ]

  return (
    <div className="clients-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Client book</div>
          <h1 className="page-title">Clients</h1>
          <div className="page-sub">
            <span>{branch.name}</span>
            <span className="dot" />
            <span>{branch.city}</span>
          </div>
        </div>
        <div className="page-actions">
          <div style={{ position: 'relative' }} ref={exportRef}>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setExportOpen((open) => !open)}
              disabled={filtered.length === 0}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
            >
              <Download size={15} />
              Export clients
              <ChevronDown size={13} />
            </button>
            {exportOpen ? (
              <div className="menu-pop" role="menu" style={{ minWidth: 220 }}>
                <button type="button" className="menu-item" onClick={() => void exportList('csv')}>
                  <Download size={15} />
                  Excel (CSV)
                </button>
                <button type="button" className="menu-item" onClick={() => void exportList('pdf')}>
                  <FileText size={15} />
                  PDF
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="stat-grid">
        {stats.map(({ icon: Icon, tone, value, label, meta }) => (
          <div className="stat" key={label}>
            <div className={`stat__icon${tone}`}>
              <Icon size={17} />
            </div>
            <div>
              <div className="stat__value">{loading ? '—' : value}</div>
              <div className="stat__label">{label}</div>
              <div className="stat__meta">{meta}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card card--flush">
        <div className="clients-toolbar">
          <div className="input-icon">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="Search name, mobile or email"
              aria-label="Search clients"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(0)
              }}
            />
          </div>
          <span className="clients-count">
            {loading ? 'Loading…' : `${plural(filtered.length, 'client')} · export follows your search`}
          </span>
        </div>

        {loadError ? (
          <div style={{ padding: 20, display: 'grid', gap: 12, justifyItems: 'start' }}>
            <div className="alert alert--error">
              <AlertCircle size={15} />
              <span>{loadError}</span>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : loading ? (
          <div style={{ padding: 18, display: 'grid', gap: 12 }}>
            <div className="skel" style={{ height: 44 }} />
            <div className="skel" style={{ height: 280 }} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Users size={18} />}
            title={query ? 'No matching clients' : 'No clients in this branch'}
            text={query ? 'Try a different name, mobile or email.' : 'Clients added at this branch will appear here.'}
          />
        ) : (
          <>
            <div className="clients-scroll">
              <table className="clients-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Mobile</th>
                    <th className="num">Visits</th>
                    <th className="num">Total spent</th>
                    <th>Last visit</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((client) => (
                    <tr key={client.id} onClick={() => setSelected(client)}>
                      <td>
                        <button type="button" className="clients-name">
                          <Avatar name={client.fullName} size={32} />
                          <span style={{ textAlign: 'left' }}>
                            <span style={{ display: 'block' }}>{client.fullName}</span>
                            <span className="clients-sub" style={{ display: 'block', fontWeight: 400 }}>
                              {client.email || 'No email'}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td>{client.mobile}</td>
                      <td className="num">{client.completedVisits}</td>
                      <td className="num">{money(client.totalSpent)}</td>
                      <td>{client.lastVisitAt ? formatShortDate(client.lastVisitAt) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pageCount > 1 ? (
              <div className="clients-pager">
                <button type="button" className="btn btn--ghost btn--sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <span>
                  Page {page + 1} of {pageCount}
                </span>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={page >= pageCount - 1}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>

      {selected ? (
        <ClientDrawer
          client={selected}
          branchId={branch.id}
          branchCode={branch.code}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  )
}