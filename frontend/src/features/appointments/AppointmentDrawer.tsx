import { useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  PlayCircle,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import type { Appointment, AppointmentStatus } from '../../types'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import { useClickAway } from '../../lib/useClickAway'
import {
  durationLabel,
  money,
  sourceLabel,
  statusMeta,
  timeRange,
} from '../../lib/format'
import { Avatar, ConfirmDialog, Drawer, Spinner, StatusBadge } from '../../components/ui'

interface AppointmentDrawerProps {
  appointment: Appointment
  canManage: boolean
  onClose: () => void
  onEdit: () => void
  onChanged: () => void
  onDeleted: () => void
}

export function AppointmentDrawer({
  appointment,
  canManage,
  onClose,
  onEdit,
  onChanged,
  onDeleted,
}: AppointmentDrawerProps) {
  const { push } = useToast()
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirm, setConfirm] = useState<'cancel' | 'noshow' | 'delete' | null>(null)
  const [reason, setReason] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  useClickAway(menuRef, () => setMenuOpen(false), menuOpen)

  const updateStatus = async (status: AppointmentStatus, cancelReason?: string) => {
    setBusy(true)
    try {
      await api<Appointment>(`/api/appointments/${appointment.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: cancelReason }),
      })
      push(
        status === 'CANCELLED'
          ? 'Appointment cancelled — the slot is free again.'
          : status === 'NO_SHOW'
            ? 'Marked as no-show.'
            : status === 'COMPLETED'
              ? 'Service completed. Visit counted for this client.'
              : status === 'IN_PROGRESS'
                ? 'Checked in — service started.'
                : 'Appointment confirmed.',
        'success',
      )
      setConfirm(null)
      setReason('')
      onChanged()
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not update this appointment.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const deleteAppointment = async () => {
    setBusy(true)
    try {
      await api<void>(`/api/appointments/${appointment.id}`, { method: 'DELETE' })
      push('Appointment deleted.', 'success')
      setConfirm(null)
      onDeleted()
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not delete this appointment.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const meta = statusMeta(appointment.status)
  const itemsLabel = appointment.items.map((item) => item.name).join(', ')

  return (
    <>
      <Drawer onClose={onClose} labelledBy="appointment-title">
        <div className="drawer__head" style={{ ['--accent' as string]: appointment.employeeColor }}>
          <div className="drawer__accent" />
          <div className="row" style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div className="row" style={{ alignItems: 'flex-start', gap: 11 }}>
              <Avatar name={appointment.customerName} color="#b9935c" size={42} square />
              <div>
                <div
                  className="serif"
                  id="appointment-title"
                  style={{ fontSize: 22, lineHeight: 1.15, letterSpacing: '-0.01em' }}
                >
                  {appointment.customerName}
                </div>
                <div className="row" style={{ gap: 7, marginTop: 5, flexWrap: 'wrap' }}>
                  <StatusBadge status={appointment.status} />
                  <span className="badge badge--muted badge--plain">{appointment.code}</span>
                  {appointment.customerVisits > 0 ? (
                    <span className="badge badge--gold badge--plain">
                      {appointment.customerVisits} visits
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>

          <div className="row" style={{ gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
            {appointment.customerMobile ? (
              <a
                href={`tel:${appointment.customerMobile}`}
                className="row"
                style={{ gap: 6, fontSize: 12, color: 'var(--muted)' }}
              >
                <Phone size={13} /> {appointment.customerMobile}
              </a>
            ) : null}
            {appointment.customerEmail ? (
              <span className="row" style={{ gap: 6, fontSize: 12, color: 'var(--muted)' }}>
                <Mail size={13} /> {appointment.customerEmail}
              </span>
            ) : null}
          </div>
        </div>

        <div className="drawer__body">
          <section>
            <div className="kv">
              <div className="kv__item">
                <span className="kv__label">Date</span>
                <span className="kv__value">
                  {format(parseISO(appointment.startAt), 'EEE, d MMM yyyy')}
                </span>
              </div>
              <div className="kv__item">
                <span className="kv__label">Time</span>
                <span className="kv__value">{timeRange(appointment.startAt, appointment.endAt)}</span>
              </div>
              <div className="kv__item">
                <span className="kv__label">Stylist</span>
                <span className="kv__value row" style={{ gap: 6 }}>
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 99,
                      background: appointment.employeeColor,
                    }}
                  />
                  {appointment.employeeName}
                </span>
              </div>
              <div className="kv__item">
                <span className="kv__label">Source</span>
                <span className="kv__value">{sourceLabel(appointment.source)}</span>
              </div>
              <div className="kv__item">
                <span className="kv__label">Branch</span>
                <span className="kv__value">{appointment.branchName}</span>
              </div>
              <div className="kv__item">
                <span className="kv__label">Duration</span>
                <span className="kv__value">{durationLabel(appointment.durationMinutes)}</span>
              </div>
            </div>
          </section>

          <section>
            <div className="drawer__section-title">
              Services · {appointment.items.length}
            </div>
            <div className="detail-items">
              {appointment.items.map((item) => (
                <div className="detail-item" key={item.id}>
                  <div>
                    <div>{item.name}</div>
                    <div className="detail-item__meta">
                      {item.durationMinutes} min · {item.category.toLowerCase()}
                    </div>
                  </div>
                  <div style={{ fontVariantNumeric: 'tabular-nums' }}>{money(item.price)}</div>
                </div>
              ))}
              <div className="totals">
                <div className="totals__line">
                  <span>Services subtotal</span>
                  <span>{money(appointment.totalAmount)}</span>
                </div>
                {Number(appointment.discount) > 0 ? (
                  <div className="totals__line">
                    <span>Discount</span>
                    <span>− {money(appointment.discount)}</span>
                  </div>
                ) : null}
                <div className="totals__line totals__line--grand">
                  <span>Payable</span>
                  <span>{money(appointment.payable)}</span>
                </div>
              </div>
            </div>
          </section>

          {appointment.notes ? (
            <section>
              <div className="drawer__section-title">Front desk notes</div>
              <div className="note-box">{appointment.notes}</div>
            </section>
          ) : null}

          {appointment.status === 'CANCELLED' && appointment.cancelReason ? (
            <div className="alert alert--error">
              <Ban size={14} />
              <span>Cancelled · {appointment.cancelReason}</span>
            </div>
          ) : null}

          <section className="timeline">
            <div className="timeline__row">
              <span>Booked by</span>
              <span style={{ color: 'var(--text)' }}>{appointment.createdBy}</span>
            </div>
            <div className="timeline__row">
              <span>Created</span>
              <span>
                {format(parseISO(appointment.createdAt), 'd MMM yyyy, h:mm a')}
              </span>
            </div>
            {appointment.updatedAt ? (
              <div className="timeline__row">
                <span>Last updated</span>
                <span>{format(parseISO(appointment.updatedAt), 'd MMM yyyy, h:mm a')}</span>
              </div>
            ) : null}
          </section>
        </div>

        <div className="drawer__foot">
          {appointment.status === 'BOOKED' ? (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => updateStatus('CONFIRMED')}
              disabled={busy}
            >
              <CheckCircle2 size={15} /> Confirm
            </button>
          ) : null}

          {appointment.status === 'BOOKED' || appointment.status === 'CONFIRMED' ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => updateStatus('IN_PROGRESS')}
              disabled={busy}
            >
              <PlayCircle size={15} /> Check in
            </button>
          ) : null}

          {appointment.status === 'IN_PROGRESS' ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => updateStatus('COMPLETED')}
              disabled={busy}
            >
              <CheckCircle2 size={15} /> Complete
            </button>
          ) : null}

          <button type="button" className="btn btn--ghost" onClick={onEdit} disabled={busy}>
            <Pencil size={14} /> Edit
          </button>

          <div style={{ position: 'relative', marginLeft: 'auto' }} ref={menuRef}>
            <button
              type="button"
              className="icon-btn icon-btn--bordered"
              aria-label="More actions"
              onClick={() => setMenuOpen((open) => !open)}
              disabled={busy}
            >
              <MoreHorizontal size={17} />
            </button>
            {menuOpen ? (
              <div
                className="menu-pop"
                style={{ top: 'auto', bottom: 'calc(100% + 8px)', right: 0 }}
                role="menu"
              >
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    setMenuOpen(false)
                    setConfirm('noshow')
                  }}
                >
                  <CalendarClock size={15} />
                  Mark no-show
                </button>
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    setMenuOpen(false)
                    setConfirm('cancel')
                  }}
                  disabled={appointment.status === 'CANCELLED'}
                >
                  <Ban size={15} />
                  Cancel appointment
                </button>
                {canManage ? (
                  <>
                    <div className="menu-divider" />
                    <button
                      type="button"
                      className="menu-item menu-item--danger"
                      onClick={() => {
                        setMenuOpen(false)
                        setConfirm('delete')
                      }}
                    >
                      <Trash2 size={15} />
                      Delete permanently
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </Drawer>

      {confirm === 'cancel' || confirm === 'noshow' ? (
        <ConfirmDialog
          title={confirm === 'cancel' ? 'Cancel this appointment?' : 'Mark as no-show?'}
          message={
            confirm === 'cancel'
              ? 'The slot opens up immediately and the client history keeps this record.'
              : 'The client did not turn up. The slot opens up immediately.'
          }
          confirmLabel={confirm === 'cancel' ? 'Cancel appointment' : 'Mark no-show'}
          busy={busy}
          onCancel={() => {
            setConfirm(null)
            setReason('')
          }}
          onConfirm={() =>
            confirm === 'cancel'
              ? updateStatus('CANCELLED', reason.trim() || undefined)
              : updateStatus('NO_SHOW')
          }
        >
          {confirm === 'cancel' ? (
            <div className="field">
              <label className="field__label" htmlFor="cancel-reason">
                Reason (optional)
              </label>
              <input
                id="cancel-reason"
                className="input"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Client rescheduled, stylist unavailable…"
                autoFocus
              />
            </div>
          ) : null}
        </ConfirmDialog>
      ) : null}

      {confirm === 'delete' ? (
        <ConfirmDialog
          title="Delete this appointment?"
          message="This removes it from the register and all reports. This cannot be undone."
          confirmLabel="Delete permanently"
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={deleteAppointment}
        >
          <div className="alert alert--warn">
            <AlertCircle size={14} />
            <span>
              {appointment.code} · {appointment.customerName} ·{' '}
              {format(parseISO(appointment.startAt), 'd MMM, h:mm a')}
            </span>
          </div>
        </ConfirmDialog>
      ) : null}

      {busy ? (
        <div
          style={{
            position: 'fixed',
            right: 18,
            bottom: 18,
            zIndex: 120,
            background: '#1f1813',
            color: '#f6eee1',
            borderRadius: 10,
            padding: '8px 12px',
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            fontSize: 12,
          }}
        >
          <Spinner /> Updating…
        </div>
      ) : null}
    </>
  )
}
