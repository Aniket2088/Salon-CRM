import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import {
  AlertCircle,
  Ban,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  Plus,
  Printer,
  Timer,
} from 'lucide-react'
import type {
  Appointment,
  AppointmentStatus,
  Branch,
  DaySummary,
  Employee,
  ScheduleResponse,
  Service,
} from '../types'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useWorkspace } from '../lib/workspace'
import { useToast } from '../lib/toast'
import { useClickAway } from '../lib/useClickAway'
import {
  dayKeyOf,
  formatDateInput,
  formatDayTitle,
  money,
  plural,
  statusMeta,
  timeLabel,
} from '../lib/format'
import { CalendarBoard, CalendarHeading } from '../features/appointments/CalendarBoard'
import { BookingModal } from '../features/appointments/BookingModal'
import { AppointmentDrawer } from '../features/appointments/AppointmentDrawer'
import { ScheduleModal } from '../features/appointments/ScheduleModal'
import { Spinner } from '../components/ui'

interface BookingState {
  appointment?: Appointment
  employeeId?: number
  startAt?: Date
}

const LEGEND: AppointmentStatus[] = ['BOOKED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export function AppointmentsPage() {
  const { branch, branchId, branches, loading: branchesLoading } = useWorkspace()
  const { user } = useAuth()
  const { push } = useToast()

  const [date, setDate] = useState(new Date())
  const [employees, setEmployees] = useState<Employee[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [summary, setSummary] = useState<DaySummary | null>(null)
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [staffFilter, setStaffFilter] = useState<'all' | number>('all')
  const [booking, setBooking] = useState<BookingState | null>(null)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const exportRef = useRef<HTMLDivElement>(null)
  const loadSequence = useRef(0)
  useClickAway(exportRef, () => setExportOpen(false), exportOpen)

  const dateKey = formatDateInput(date)
  const canManage = Boolean(user && ['OWNER', 'ADMIN', 'MANAGER'].includes(user.role))

  const load = useCallback(
    async (silent = false) => {
      if (!branchId) return
      const sequence = ++loadSequence.current
      if (!silent) setLoading(true)
      setLoadError(null)
      try {
        const [staff, scheduleData, appointmentsData, summaryData] = await Promise.all([
          api<Employee[]>(`/api/employees?branchId=${branchId}`),
          api<ScheduleResponse>(`/api/schedule?branchId=${branchId}`),
          api<Appointment[]>(
            `/api/appointments?branchId=${branchId}&from=${dateKey}&to=${dateKey}`,
          ),
          api<DaySummary>(`/api/appointments/summary?branchId=${branchId}&date=${dateKey}`),
        ])
        if (sequence !== loadSequence.current) return
        setEmployees(staff)
        setSchedule(scheduleData)
        setAppointments(appointmentsData)
        setSummary(summaryData)
      } catch (error) {
        if (sequence !== loadSequence.current) return
        const message =
          error instanceof ApiError ? error.message : 'Could not load this appointment day.'
        setLoadError(message)
        if (!silent) push(message, 'error')
      } finally {
        if (sequence === loadSequence.current) setLoading(false)
      }
    },
    [branchId, dateKey, push],
  )

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    let cancelled = false
    api<Service[]>('/api/services')
      .then((data) => {
        if (!cancelled) setServices(data)
      })
      .catch(() => {
        if (!cancelled) push('Service catalogue could not be loaded.', 'error')
      })
    return () => {
      cancelled = true
    }
  }, [push])

  useEffect(() => {
    setStaffFilter('all')
    setDetailId(null)
    setSettingsOpen(false)
  }, [branchId])

  useEffect(() => {
    if (staffFilter !== 'all' && !employees.some((employee) => employee.id === staffFilter)) {
      setStaffFilter('all')
    }
  }, [employees, staffFilter])

  const day = dayKeyOf(date)
  const holiday = schedule?.holidays.find((entry) => entry.date === dateKey)
  const branchWeeklyOff = Boolean(schedule?.weeklyOffDays.includes(day))
  const closedReason = holiday
    ? `Closed for ${holiday.name}`
    : branchWeeklyOff
      ? `Closed every ${format(date, 'EEEE')}`
      : null

  const visibleEmployees = useMemo(
    () => (staffFilter === 'all' ? employees : employees.filter((employee) => employee.id === staffFilter)),
    [employees, staffFilter],
  )

  const detail = useMemo(
    () => appointments.find((appointment) => appointment.id === detailId) ?? null,
    [appointments, detailId],
  )

  const defaultStart = useCallback(() => {
    const next = new Date(date)
    const now = new Date()
    if (formatDateInput(date) !== formatDateInput(now)) {
      next.setHours(10, 0, 0, 0)
      return next
    }
    const openMinutes =
      Number(branch?.openingTime.slice(0, 2) ?? 9) * 60 +
      Number(branch?.openingTime.slice(3, 5) ?? 0)
    const closeMinutes =
      Number(branch?.closingTime.slice(0, 2) ?? 21) * 60 +
      Number(branch?.closingTime.slice(3, 5) ?? 0)
    const nowMinutes = now.getHours() * 60 + now.getMinutes()

    if (nowMinutes >= closeMinutes - 45) {
      next.setDate(next.getDate() + 1)
      next.setHours(Math.max(10, Math.floor(openMinutes / 60) + 1), 0, 0, 0)
      return next
    }

    const minutes = Math.min(
      closeMinutes - 15,
      Math.max(openMinutes, Math.ceil(nowMinutes / 15) * 15 + 15),
    )
    next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
    return next
  }, [date, branch])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (booking || detailId || settingsOpen) return
      if (event.key === 'ArrowLeft') setDate((current) => addDays(current, -1))
      if (event.key === 'ArrowRight') setDate((current) => addDays(current, 1))
      if (event.key.toLowerCase() === 't') setDate(new Date())
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        setBooking({ startAt: defaultStart() })
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [booking, detailId, settingsOpen, defaultStart])

  const handleSaved = async (saved: Appointment, mode: 'created' | 'updated') => {
    setBooking(null)
    push(
      mode === 'created'
        ? `Appointment confirmed for ${saved.customerName}.`
        : 'Appointment updated.',
      'success',
    )
    await load(true)
    if (mode === 'created') setDetailId(saved.id)
  }

  const csvCell = (value: string | number | null | undefined) => {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }

  const exportCsv = () => {
    const header = [
      'Code',
      'Date',
      'Start',
      'End',
      'Client',
      'Mobile',
      'Stylist',
      'Services',
      'Duration (min)',
      'Amount',
      'Discount',
      'Payable',
      'Status',
      'Source',
      'Notes',
    ]
    const rows = appointments.map((appointment) => [
      appointment.code,
      format(parseISO(appointment.startAt), 'yyyy-MM-dd'),
      format(parseISO(appointment.startAt), 'HH:mm'),
      format(parseISO(appointment.endAt), 'HH:mm'),
      appointment.customerName,
      appointment.customerMobile ?? '',
      appointment.employeeName,
      appointment.items.map((item) => item.name).join(' | '),
      appointment.durationMinutes,
      appointment.totalAmount,
      appointment.discount,
      appointment.payable,
      statusMeta(appointment.status).label,
      appointment.source,
      appointment.notes ?? '',
    ])
    const csv = `\ufeff${[header, ...rows]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n')}`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `appointments-${branch?.code ?? 'salon'}-${dateKey}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setExportOpen(false)
    push('Day register exported for Excel.', 'success')
  }

  const printDay = () => {
    setExportOpen(false)
    window.setTimeout(() => window.print(), 60)
  }

  const reload = () => {
    void load(true)
  }

  if (branchesLoading || !branch) {
    return (
      <div className="cal-empty" style={{ minHeight: '50vh' }}>
        <Spinner dark />
        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Loading your workspace…</span>
      </div>
    )
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Front desk · Phase 1</div>
          <h1 className="page-title">Appointments</h1>
          <div className="page-sub">
            <span>{branch.name}</span>
            <span className="dot" />
            <span>
              {branch.city} · open {timeLabel(`2000-01-01T${branch.openingTime.slice(0, 5)}`)} –{' '}
              {timeLabel(`2000-01-01T${branch.closingTime.slice(0, 5)}`)}
            </span>
            <span className="dot" />
            <span>{employees.length} team members</span>
            {closedReason ? <span className="badge badge--cancelled">{closedReason}</span> : null}
          </div>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setSettingsOpen(true)}
            disabled={!schedule}
          >
            <CalendarOff size={15} />
            Weekly offs &amp; holidays
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setBooking({ startAt: defaultStart() })}
          >
            <Plus size={15} />
            New appointment
          </button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="stat__icon">
            <CalendarCheck2 size={17} />
          </div>
          <div>
            <div className="stat__value">{summary?.total ?? 0}</div>
            <div className="stat__label">Bookings today</div>
            <div className="stat__meta">{summary?.upcoming ?? 0} still to arrive</div>
          </div>
        </div>
        <div className="stat">
          <div className="stat__icon stat__icon--blue">
            <CircleDollarSign size={17} />
          </div>
          <div>
            <div className="stat__value">{money(summary?.scheduledValue ?? 0)}</div>
            <div className="stat__label">Expected revenue</div>
            <div className="stat__meta">{plural(summary?.completed ?? 0, 'service')} completed</div>
          </div>
        </div>
        <div className="stat">
          <div className="stat__icon stat__icon--green">
            <CheckCircle2 size={17} />
          </div>
          <div>
            <div className="stat__value">{summary?.completed ?? 0}</div>
            <div className="stat__label">Completed</div>
            <div className="stat__meta">{money(summary?.completedValue ?? 0)} closed value</div>
          </div>
        </div>
        <div className="stat">
          <div className="stat__icon stat__icon--red">
            <Ban size={17} />
          </div>
          <div>
            <div className="stat__value">{summary?.cancelled ?? 0}</div>
            <div className="stat__label">Cancelled / no-show</div>
            <div className="stat__meta">Slots released back to the desk</div>
          </div>
        </div>
      </div>

      <div className="cal-card">
        <div className="cal-toolbar">
          <div className="date-nav">
            <button
              type="button"
              className="btn btn--icon btn--ghost btn--sm"
              onClick={() => setDate((current) => addDays(current, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setDate(new Date())}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn--icon btn--ghost btn--sm"
              onClick={() => setDate((current) => addDays(current, 1))}
              aria-label="Next day"
            >
              <ChevronRight size={16} />
            </button>
            <input
              type="date"
              className="input"
              style={{ height: 34, width: 148, marginLeft: 4 }}
              value={dateKey}
              onChange={(event) => {
                if (!event.target.value) return
                setDate(new Date(`${event.target.value}T12:00:00`))
              }}
              aria-label="Jump to date"
            />
          </div>

          <CalendarHeading date={date} branch={branch} />

          <div className="cal-toolbar__right">
            <select
              className="select"
              style={{ height: 36, width: 176 }}
              value={String(staffFilter)}
              onChange={(event) =>
                setStaffFilter(event.target.value === 'all' ? 'all' : Number(event.target.value))
              }
              aria-label="Filter by stylist"
            >
              <option value="all">All stylists</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>

            <div style={{ position: 'relative' }} ref={exportRef}>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setExportOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={exportOpen}
              >
                <Download size={14} />
                Export
                <ChevronDown size={13} />
              </button>
              {exportOpen ? (
                <div className="menu-pop" role="menu" style={{ minWidth: 220 }}>
                  <button type="button" className="menu-item" onClick={exportCsv}>
                    <Download size={15} />
                    Download day register (CSV)
                  </button>
                  <button type="button" className="menu-item" onClick={printDay}>
                    <Printer size={15} />
                    Print day sheet
                  </button>
                  <div className="menu-divider" />
                  <div style={{ padding: '4px 10px 8px', fontSize: 10.5, color: '#a99c8d' }}>
                    PDF export arrives with the reports module.
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {closedReason ? (
          <div className="branch-closed">
            <CalendarOff size={15} />
            <span>
              <b>{closedReason}</b> — new bookings are blocked for this day. Existing appointments
              stay visible.
            </span>
          </div>
        ) : null}

        {loadError ? (
          <div style={{ padding: 20 }}>
            <div className="alert alert--error">
              <AlertCircle size={15} />
              <span>{loadError}</span>
            </div>
          </div>
        ) : loading ? (
          <div style={{ padding: 18, display: 'grid', gap: 12 }}>
            <div className="skel" style={{ height: 44 }} />
            <div className="skel" style={{ height: 380 }} />
          </div>
        ) : (
          <CalendarBoard
            branch={branch}
            date={date}
            employees={visibleEmployees}
            appointments={appointments}
            schedule={schedule}
            loading={loading}
            onSlotClick={(employee, start) => setBooking({ employeeId: employee.id, startAt: start })}
            onAppointmentClick={(appointment) => setDetailId(appointment.id)}
            onStaffClick={(employee) =>
              setStaffFilter((current) => (current === employee.id ? 'all' : employee.id))
            }
          />
        )}

        <div className="cal-legend">
          {LEGEND.map((status) => (
            <span className="legend-item" key={status}>
              <span
                className="legend-swatch"
                style={{ background: statusMeta(status).color }}
              />
              {statusMeta(status).label}
            </span>
          ))}
          <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Timer size={12} />
            {appointments.length} appointments · click an empty slot to book ·{' '}
            <kbd style={{ fontFamily: 'inherit', fontSize: 10 }}>←</kbd>{' '}
            <kbd style={{ fontFamily: 'inherit', fontSize: 10 }}>→</kbd> change day
          </span>
        </div>
      </div>

      {booking ? (
        <BookingModal
          branch={branch}
          employees={employees}
          services={services}
          appointment={booking.appointment}
          prefillEmployeeId={booking.employeeId}
          prefillStart={booking.startAt}
          onClose={() => setBooking(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {detail ? (
        <AppointmentDrawer
          appointment={detail}
          canManage={canManage}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setBooking({ appointment: detail })
            setDetailId(null)
          }}
          onChanged={reload}
          onDeleted={() => {
            setDetailId(null)
            reload()
          }}
        />
      ) : null}

      {settingsOpen && schedule ? (
        <ScheduleModal
          branch={branch}
          branches={branches}
          employees={employees}
          schedule={schedule}
          onClose={() => setSettingsOpen(false)}
          onChanged={reload}
        />
      ) : null}

      <div className="print-only">
        <div className="print-sheet">
          <h1>{branch.name}</h1>
          <div className="print-sheet__meta">
            <span>Appointment register · {formatDayTitle(date)}</span>
            <span>Generated {format(new Date(), 'd MMM yyyy, h:mm a')}</span>
          </div>
          {appointments.length === 0 ? (
            <p>No appointments found for this day.</p>
          ) : (
            <table className="print-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Client</th>
                  <th>Mobile</th>
                  <th>Stylist</th>
                  <th>Services</th>
                  <th>Min</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td>
                      {format(parseISO(appointment.startAt), 'h:mm a')} –{' '}
                      {format(parseISO(appointment.endAt), 'h:mm a')}
                    </td>
                    <td>{appointment.customerName}</td>
                    <td>{appointment.customerMobile ?? '—'}</td>
                    <td>{appointment.employeeName}</td>
                    <td>{appointment.items.map((item) => item.name).join(', ')}</td>
                    <td>{appointment.durationMinutes}</td>
                    <td>{money(appointment.payable)}</td>
                    <td>{statusMeta(appointment.status).label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div style={{ marginTop: 14, fontSize: 10, color: '#444', display: 'flex', justifyContent: 'space-between' }}>
            <span>
              <CalendarDays size={10} style={{ verticalAlign: '-1px' }} /> SalonSuite · front desk
              register
            </span>
            <span>
              <CalendarClock size={10} style={{ verticalAlign: '-1px' }} /> {appointments.length}{' '}
              appointments
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
