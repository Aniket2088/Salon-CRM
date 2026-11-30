import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CircleDollarSign,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Eye,
  Layers,
} from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { CATEGORY_LABELS, categoryLabel, money, plural } from '../lib/format'
import { ConfirmDialog, EmptyState } from '../components/ui'
import { ServiceFormModal } from '../features/services/ServiceFormModal'
import type { ManagedService } from '../features/services/types'
import type { ServiceCategory } from '../types'
import '../features/services/services.css'

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ServiceCategory[]
type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

function byCategoryThenName(a: ManagedService, b: ManagedService) {
  return a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
}

export function ServicesPage() {
  const { user } = useAuth()
  const { push } = useToast()
  const canManage = user?.role === 'OWNER' || user?.role === 'ADMIN' || user?.role === 'MANAGER'

  const [services, setServices] = useState<ManagedService[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ServiceCategory | 'ALL'>('ALL')
  const [status, setStatus] = useState<StatusFilter>('ALL')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ManagedService | null>(null)
  const [deleting, setDeleting] = useState<ManagedService | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      setServices(await api<ManagedService[]>('/api/services/manage'))
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Could not load services.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return services.filter((service) => {
      if (category !== 'ALL' && service.category !== category) return false
      if (status === 'ACTIVE' && !service.active) return false
      if (status === 'INACTIVE' && service.active) return false
      if (!term) return true
      return (
        service.name.toLowerCase().includes(term) ||
        (service.description ?? '').toLowerCase().includes(term)
      )
    })
  }, [services, query, category, status])

  const activeCount = services.filter((service) => service.active).length
  const averagePrice = services.length
    ? services.reduce((sum, service) => sum + Number(service.price), 0) / services.length
    : 0

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (service: ManagedService) => {
    setEditing(service)
    setFormOpen(true)
  }

  const handleSaved = (saved: ManagedService, mode: 'created' | 'updated') => {
    setServices((current) =>
      (mode === 'created' ? [...current, saved] : current.map((s) => (s.id === saved.id ? saved : s))).sort(
        byCategoryThenName,
      ),
    )
    setFormOpen(false)
    setEditing(null)
  }

  const toggleActive = async (service: ManagedService) => {
    setBusyId(service.id)
    try {
      const updated = await api<ManagedService>(`/api/services/${service.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !service.active }),
      })
      setServices((current) => current.map((s) => (s.id === updated.id ? updated : s)))
      push(updated.active ? `${updated.name} is active again.` : `${updated.name} hidden from new bookings.`, 'success')
    } catch (error) {
      push(error instanceof ApiError ? error.message : 'Could not change the status.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setBusyId(deleting.id)
    try {
      await api<void>(`/api/services/${deleting.id}`, { method: 'DELETE' })
      setServices((current) => current.filter((s) => s.id !== deleting.id))
      push(`${deleting.name} deleted.`, 'success')
      setDeleting(null)
    } catch (error) {
      push(error instanceof ApiError ? error.message : 'Could not delete this service.', 'error')
      setDeleting(null)
    } finally {
      setBusyId(null)
    }
  }

  const stats = [
    { icon: Sparkles, tone: '', value: services.length, label: 'Services', meta: 'In your catalogue' },
    { icon: Eye, tone: ' stat__icon--green', value: activeCount, label: 'Active', meta: 'Open for booking' },
    { icon: EyeOff, tone: ' stat__icon--red', value: services.length - activeCount, label: 'Inactive', meta: 'Hidden from booking' },
    { icon: CircleDollarSign, tone: '', value: money(Math.round(averagePrice)), label: 'Average price', meta: 'Across all services' },
  ]

  return (
    <div className="services-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Catalogue</div>
          <h1 className="page-title">Services &amp; rates</h1>
          <div className="page-sub">
            <span>Prices and durations used when booking appointments</span>
          </div>
        </div>
        {canManage ? (
          <div className="page-actions">
            <button type="button" className="btn btn--primary" onClick={openAdd}>
              <Plus size={15} />
              Add service
            </button>
          </div>
        ) : null}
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
        <div className="services-toolbar">
          <div className="services-toolbar__filters">
            <div className="input-icon">
              <Search size={15} />
              <input
                type="search"
                className="input"
                placeholder="Search services"
                aria-label="Search services"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <select
              className="select"
              aria-label="Filter by category"
              value={category}
              onChange={(event) => setCategory(event.target.value as ServiceCategory | 'ALL')}
            >
              <option value="ALL">All categories</option>
              {CATEGORIES.map((key) => (
                <option key={key} value={key}>
                  {CATEGORY_LABELS[key]}
                </option>
              ))}
            </select>
            <select
              className="select"
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusFilter)}
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
          <span className="services-count">{loading ? 'Loading…' : plural(filtered.length, 'service')}</span>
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
            icon={<Layers size={18} />}
            title={services.length === 0 ? 'No services yet' : 'No matching services'}
            text={
              services.length === 0
                ? 'Add your first service to start taking bookings.'
                : 'Try a different search or clear the filters.'
            }
            action={
              canManage && services.length === 0 ? (
                <button type="button" className="btn btn--primary btn--sm" onClick={openAdd}>
                  <Plus size={14} />
                  Add service
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="services-scroll">
            <table className="services-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Category</th>
                  <th className="num">Duration</th>
                  <th className="num">Price</th>
                  <th>Status</th>
                  {canManage ? <th className="actions">Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {filtered.map((service) => (
                  <tr key={service.id} className={service.active ? '' : 'is-inactive'}>
                    <td>
                      <span className="services-name">{service.name}</span>
                      {service.description ? (
                        <span className="services-desc" title={service.description}>
                          {service.description}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <span className="badge badge--gold badge--plain">{categoryLabel(service.category)}</span>
                    </td>
                    <td className="num">{service.durationMinutes} min</td>
                    <td className="num">{money(service.price)}</td>
                    <td>
                      <span className={`badge ${service.active ? 'badge--completed' : 'badge--muted'}`}>
                        {service.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {canManage ? (
                      <td className="actions">
                        <span className="services-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title={service.active ? 'Deactivate' : 'Activate'}
                            aria-label={service.active ? `Deactivate ${service.name}` : `Activate ${service.name}`}
                            disabled={busyId === service.id}
                            onClick={() => void toggleActive(service)}
                          >
                            {service.active ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit"
                            aria-label={`Edit ${service.name}`}
                            onClick={() => openEdit(service)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Delete"
                            aria-label={`Delete ${service.name}`}
                            style={{ color: '#b4483c' }}
                            onClick={() => setDeleting(service)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </span>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen ? (
        <ServiceFormModal
          service={editing}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
          }}
          onSaved={handleSaved}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message={
            deleting.bookingCount > 0
              ? `This service is used in ${plural(deleting.bookingCount, 'appointment')}, so it cannot be deleted. Deactivate it instead.`
              : deleting.staffCount > 0
                ? `It will also be removed from ${plural(deleting.staffCount, 'team member')}'s skills. This cannot be undone.`
                : 'This cannot be undone.'
          }
          confirmLabel="Delete service"
          busy={busyId === deleting.id}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </div>
  )
}