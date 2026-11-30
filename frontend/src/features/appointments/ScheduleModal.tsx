import { useMemo, useState, type CSSProperties } from 'react'
import { format } from 'date-fns'
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarDays,
  CalendarOff,
  Plus,
  Trash2,
} from 'lucide-react'
import type { Branch, DayKey, Employee, Holiday, ScheduleResponse } from '../../types'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import { DAYS, formatShortDate } from '../../lib/format'
import { Avatar, Modal, ModalClose, Spinner } from '../../components/ui'

interface ScheduleModalProps {
  branch: Branch
  branches: Branch[]
  employees: Employee[]
  schedule: ScheduleResponse
  onClose: () => void
  onChanged: () => void
}

type Tab = 'weekly' | 'holidays' | 'team'

const DAY_PILL_STYLE: CSSProperties = {
  minWidth: 34,
  height: 28,
  padding: '0 5px',
  fontSize: 10.5,
}

export function ScheduleModal({
  branch,
  branches,
  employees,
  schedule,
  onClose,
  onChanged,
}: ScheduleModalProps) {
  const { push } = useToast()
  const [tab, setTab] = useState<Tab>('weekly')
  const [branchDays, setBranchDays] = useState<Set<DayKey>>(new Set(schedule.weeklyOffDays))
  const [staffDays, setStaffDays] = useState<Record<number, Set<DayKey>>>(
    Object.fromEntries(schedule.employees.map((entry) => [entry.id, new Set(entry.weeklyOffDays)])),
  )
  const [holidays, setHolidays] = useState<Holiday[]>(schedule.holidays ?? [])
  const [holidayForm, setHolidayForm] = useState({ date: '', name: '' })
  const [busy, setBusy] = useState<string | null>(null)
  const [transferSelection, setTransferSelection] = useState<Record<number, number>>({})

  const otherBranches = useMemo(
    () => branches.filter((entry) => entry.id !== branch.id),
    [branches, branch.id],
  )

  const toggleBranchDay = async (key: DayKey) => {
    const next = new Set(branchDays)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    const previous = branchDays
    setBranchDays(next)
    setBusy('branch')
    try {
      await api('/api/schedule/weekly-off', {
        method: 'PUT',
        body: JSON.stringify({ branchId: branch.id, days: [...next] }),
      })
      push('Salon opening days updated.', 'success')
      onChanged()
    } catch (err) {
      setBranchDays(previous)
      push(err instanceof ApiError ? err.message : 'Could not update opening days.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const toggleStaffDay = async (employeeId: number, key: DayKey) => {
    const current = staffDays[employeeId] ?? new Set<DayKey>()
    const next = new Set(current)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setStaffDays((state) => ({ ...state, [employeeId]: next }))
    setBusy(`staff-${employeeId}`)
    try {
      await api(`/api/schedule/employees/${employeeId}/weekly-off`, {
        method: 'PUT',
        body: JSON.stringify({ days: [...next] }),
      })
      push('Weekly off updated.', 'success')
      onChanged()
    } catch (err) {
      setStaffDays((state) => ({ ...state, [employeeId]: current }))
      push(err instanceof ApiError ? err.message : 'Could not update this weekly off.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const addHoliday = async () => {
    if (!holidayForm.date) {
      push('Pick a date for the holiday.', 'error')
      return
    }
    setBusy('holiday')
    try {
      const created = await api<Holiday>('/api/schedule/holidays', {
        method: 'POST',
        body: JSON.stringify({
          branchId: branch.id,
          date: holidayForm.date,
          name: holidayForm.name.trim() || 'Salon holiday',
        }),
      })
      setHolidays((current) =>
        [...current, created].sort((a, b) => a.date.localeCompare(b.date)),
      )
      setHolidayForm({ date: '', name: '' })
      push('Holiday added — bookings are blocked on that day.', 'success')
      onChanged()
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not add this holiday.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const removeHoliday = async (holiday: Holiday) => {
    setBusy(`holiday-${holiday.id}`)
    try {
      await api<void>(`/api/schedule/holidays/${holiday.id}`, { method: 'DELETE' })
      setHolidays((current) => current.filter((entry) => entry.id !== holiday.id))
      push('Holiday removed.', 'success')
      onChanged()
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not remove this holiday.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const transfer = async (employee: Employee) => {
    const targetId = transferSelection[employee.id] ?? otherBranches[0]?.id
    if (!targetId) return
    const target = branches.find((entry) => entry.id === targetId)
    setBusy(`transfer-${employee.id}`)
    try {
      await api(`/api/employees/${employee.id}/branch`, {
        method: 'PATCH',
        body: JSON.stringify({ branchId: targetId }),
      })
      push(`${employee.name} moved to ${target?.name ?? 'the selected branch'}.`, 'success')
      onChanged()
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not transfer this team member.', 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal onClose={onClose} size="md" labelledBy="schedule-title">
      <div className="modal__head">
        <div>
          <div className="modal__title" id="schedule-title">
            Weekly offs, holidays &amp; transfers
          </div>
          <div className="modal__sub">
            {branch.name} · changes apply to new bookings immediately
          </div>
        </div>
        <ModalClose onClose={onClose} />
      </div>

      <div className="modal__body" style={{ display: 'grid', gap: 18 }}>
        <div className="tabs" role="tablist" aria-label="Schedule settings">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'weekly'}
            onClick={() => setTab('weekly')}
          >
            Opening days
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'holidays'}
            onClick={() => setTab('holidays')}
          >
            Holidays
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'team'}
            onClick={() => setTab('team')}
          >
            Team &amp; transfers
          </button>
        </div>

        {tab === 'weekly' ? (
          <div className="stack" style={{ gap: 18 }}>
            <section>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="card__title">Salon opening days</div>
                  <div className="card__sub">
                    Tap a day to close the branch every week. Closed days block all stylists.
                  </div>
                </div>
                {busy === 'branch' ? <Spinner dark /> : null}
              </div>
              <div className="day-pills" style={{ marginTop: 12 }}>
                {DAYS.map((day) => (
                  <button
                    type="button"
                    key={day.key}
                    className={`day-pill day-pill--off${branchDays.has(day.key) ? '' : ' is-open'}`}
                    aria-pressed={branchDays.has(day.key)}
                    onClick={() => toggleBranchDay(day.key)}
                    title={branchDays.has(day.key) ? `${day.full} — closed` : `${day.full} — open`}
                  >
                    {day.short}
                  </button>
                ))}
              </div>
              <p className="field__hint" style={{ marginTop: 8 }}>
                Highlighted days are <b>closed</b>. Everything else is open during branch hours.
              </p>
            </section>

            <section>
              <div className="card__title" style={{ marginBottom: 2 }}>
                Team weekly offs
              </div>
              <div className="card__sub" style={{ marginBottom: 8 }}>
                Individual off days remove that stylist&apos;s column slots for the day.
              </div>
              {schedule.employees.length === 0 ? (
                <p className="field__hint">No active team members in this branch yet.</p>
              ) : (
                schedule.employees.map((member) => {
                  const days = staffDays[member.id] ?? new Set<DayKey>()
                  return (
                    <div className="settings-row" key={member.id}>
                      <Avatar name={member.name} color={member.color} size={34} />
                      <div className="settings-row__main">
                        <div className="settings-row__name">{member.name}</div>
                        <div className="settings-row__meta">
                          {days.size === 0
                            ? 'Available all week'
                            : `Off ${[...days].map((key) => DAYS.find((day) => day.key === key)?.short).join(', ')}`}
                        </div>
                      </div>
                      <div className="day-pills">
                        {DAYS.map((day) => (
                          <button
                            type="button"
                            key={day.key}
                            className={`day-pill day-pill--off${days.has(day.key) ? '' : ' is-open'}`}
                            style={DAY_PILL_STYLE}
                            aria-pressed={days.has(day.key)}
                            disabled={busy === `staff-${member.id}`}
                            onClick={() => toggleStaffDay(member.id, day.key)}
                            title={day.full}
                          >
                            {day.short}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })
              )}
            </section>
          </div>
        ) : null}

        {tab === 'holidays' ? (
          <div className="stack" style={{ gap: 16 }}>
            <section>
              <div className="card__title">Add a salon holiday</div>
              <div className="card__sub" style={{ marginBottom: 10 }}>
                One-off closures — festivals, maintenance, training days.
              </div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="date"
                  className="input"
                  style={{ width: 160 }}
                  value={holidayForm.date}
                  onChange={(event) => setHolidayForm({ ...holidayForm, date: event.target.value })}
                  aria-label="Holiday date"
                />
                <input
                  className="input grow"
                  style={{ minWidth: 160 }}
                  placeholder="Holiday name (e.g. Diwali)"
                  value={holidayForm.name}
                  onChange={(event) => setHolidayForm({ ...holidayForm, name: event.target.value })}
                  aria-label="Holiday name"
                />
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={addHoliday}
                  disabled={busy === 'holiday'}
                >
                  {busy === 'holiday' ? <Spinner /> : <Plus size={15} />}
                  Add
                </button>
              </div>
            </section>

            <section>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <div className="card__title">Upcoming closures</div>
                <span className="badge badge--muted badge--plain">{holidays.length}</span>
              </div>
              {holidays.length === 0 ? (
                <div className="alert alert--info">
                  <CalendarDays size={14} />
                  <span>No holidays configured for this branch yet.</span>
                </div>
              ) : (
                <div className="stack" style={{ gap: 7 }}>
                  {holidays.map((holiday) => (
                    <div className="holiday-row" key={holiday.id}>
                      <div className="holiday-date">
                        <div className="holiday-date__day">{format(new Date(`${holiday.date}T00:00:00`), 'd')}</div>
                        <div className="holiday-date__mon">
                          {format(new Date(`${holiday.date}T00:00:00`), 'MMM')}
                        </div>
                      </div>
                      <div className="grow">
                        <div style={{ fontSize: 12.8, fontWeight: 550 }}>{holiday.name}</div>
                        <div style={{ fontSize: 10.5, color: 'var(--muted-2)' }}>
                          {formatShortDate(`${holiday.date}T00:00:00`)} · closed all day
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remove ${holiday.name}`}
                        disabled={busy === `holiday-${holiday.id}`}
                        onClick={() => removeHoliday(holiday)}
                      >
                        {busy === `holiday-${holiday.id}` ? <Spinner dark /> : <Trash2 size={15} />}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {tab === 'team' ? (
          <div className="stack" style={{ gap: 14 }}>
            <div className="alert alert--info">
              <ArrowLeftRight size={14} />
              <span>
                Transferring moves a stylist&apos;s column and future availability to another branch.
                Appointments already booked stay with the branch they were made in.
              </span>
            </div>

            {employees.map((employee) => {
              const targetId = transferSelection[employee.id] ?? otherBranches[0]?.id ?? 0
              return (
                <div className="settings-row" key={employee.id}>
                  <Avatar name={employee.name} color={employee.color} size={36} />
                  <div className="settings-row__main">
                    <div className="settings-row__name">{employee.name}</div>
                    <div className="settings-row__meta">
                      {employee.designation} · currently at {employee.branchName}
                    </div>
                  </div>
                  <select
                    className="select"
                    style={{ width: 190, height: 36 }}
                    value={targetId}
                    onChange={(event) =>
                      setTransferSelection({ ...transferSelection, [employee.id]: Number(event.target.value) })
                    }
                    aria-label={`Move ${employee.name} to branch`}
                  >
                    {otherBranches.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name.replace('Gazelle Salon — ', '')}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => transfer(employee)}
                    disabled={busy === `transfer-${employee.id}` || otherBranches.length === 0}
                  >
                    {busy === `transfer-${employee.id}` ? <Spinner dark /> : <ArrowLeftRight size={13} />}
                    Transfer
                  </button>
                </div>
              )
            })}
          </div>
        ) : null}

        <div className="alert alert--warn" style={{ fontSize: 11.5 }}>
          <AlertCircle size={14} />
          <span>
            This is a live calendar — offs, holidays and transfers take effect for new bookings
            the moment you save them.
          </span>
        </div>
      </div>

      <div className="modal__foot">
        <span className="modal__foot-note">
          <CalendarOff size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
          Closed days never accept online or front-desk bookings.
        </span>
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  )
}
