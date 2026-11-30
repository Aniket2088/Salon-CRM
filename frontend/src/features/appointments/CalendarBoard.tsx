import type { MouseEvent as ReactMouseEvent } from 'react'
import { format } from 'date-fns'
import type { Appointment, Branch, Employee, ScheduleResponse } from '../../types'
import {
  dayKeyOf,
  durationLabel,
  formatDayTitle,
  minutesFromTime,
  statusMeta,
  timeLabel,
} from '../../lib/format'
import { EmptyState } from '../../components/ui'
import { CalendarOff, Clock, UserRound } from 'lucide-react'

const HOUR_HEIGHT = 92
const PX_PER_MINUTE = HOUR_HEIGHT / 60

interface CalendarBoardProps {
  branch: Branch
  date: Date
  employees: Employee[]
  appointments: Appointment[]
  schedule: ScheduleResponse | null
  loading: boolean
  onSlotClick: (employee: Employee, start: Date) => void
  onAppointmentClick: (appointment: Appointment) => void
  onStaffClick: (employee: Employee) => void
}

function toMinutes(value: string): number {
  return minutesFromTime(value.slice(0, 5))
}

function hourLabel(minutes: number): string {
  const date = new Date()
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return format(date, 'h a')
}

export function CalendarBoard({
  branch,
  date,
  employees,
  appointments,
  schedule,
  loading,
  onSlotClick,
  onAppointmentClick,
  onStaffClick,
}: CalendarBoardProps) {
  const day = dayKeyOf(date)
  const holiday = schedule?.holidays.find((entry) => entry.date === format(date, 'yyyy-MM-dd'))
  const branchClosed =
    Boolean(schedule?.weeklyOffDays.includes(day)) || Boolean(holiday)

  const openMinutes = toMinutes(branch.openingTime)
  const closeMinutes = toMinutes(branch.closingTime)
  const gridStart = Math.floor(openMinutes / 60) * 60
  const gridEnd = Math.ceil(closeMinutes / 60) * 60
  const totalHeight = ((gridEnd - gridStart) / 60) * HOUR_HEIGHT
  const slot = branch.slotMinutes || 15

  const labels: number[] = []
  for (let minute = gridStart; minute < gridEnd; minute += 60) labels.push(minute)

  const now = new Date()
  const isToday = format(now, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd')
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const showNow = isToday && nowMinutes > gridStart && nowMinutes < gridEnd

  const handleColumnClick = (employee: Employee, event: ReactMouseEvent<HTMLDivElement>) => {
    if (branchClosed || employee.weeklyOffDays.includes(day) || !employee.active) return
    const rect = event.currentTarget.getBoundingClientRect()
    const offset = event.clientY - rect.top
    const raw = gridStart + offset / PX_PER_MINUTE
    const snapped = Math.round(raw / slot) * slot
    const bounded = Math.max(openMinutes, Math.min(closeMinutes - slot, snapped))
    const start = new Date(date)
    start.setHours(Math.floor(bounded / 60), bounded % 60, 0, 0)
    onSlotClick(employee, start)
  }

  if (!loading && employees.length === 0) {
    return (
      <div className="cal-card">
        <EmptyState
          icon={<UserRound size={20} />}
          title="No team members at this branch"
          text="Move a stylist here from Schedule settings → Team & transfers, then their column will appear."
        />
      </div>
    )
  }

  return (
    <div className="cal-scroll">
      <div
        className="cal-inner"
        style={{ ['--staff-count' as string]: Math.max(employees.length, 1) }}
      >
        <div className="cal-corner">IST</div>

        {employees.map((employee) => {
          const off = employee.weeklyOffDays.includes(day)
          return (
            <div
              key={`head-${employee.id}`}
              className="staff-head"
              role="button"
              tabIndex={0}
              title={`${employee.name} · ${employee.designation}`}
              onClick={() => onStaffClick(employee)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onStaffClick(employee)
                }
              }}
            >
              <span
                className="avatar"
                style={{
                  ['--size' as string]: '26px',
                  background: employee.color,
                  opacity: off || branchClosed ? 0.5 : 1,
                }}
                aria-hidden="true"
              >
                {employee.name
                  .split(' ')
                  .slice(0, 2)
                  .map((part) => part.charAt(0))
                  .join('')}
              </span>
              <span className="staff-head__text">
                <span className="staff-head__name" style={{ display: 'block' }}>
                  {employee.name}
                </span>
                <span className="staff-head__role" style={{ display: 'block' }}>
                  {branchClosed ? 'Salon closed' : off ? 'Weekly off' : employee.designation}
                </span>
              </span>
            </div>
          )
        })}

        <div className="cal-times">
          {labels.map((minute) => (
            <div
              key={minute}
              className="time-label"
              style={{ position: 'absolute', top: (minute - gridStart) * PX_PER_MINUTE, left: 0, right: 0 }}
            >
              <span>{hourLabel(minute)}</span>
            </div>
          ))}
        </div>

        {employees.map((employee) => {
          const off = employee.weeklyOffDays.includes(day) || branchClosed
          const items = appointments
            .filter((appointment) => appointment.employeeId === employee.id)
            .sort((a, b) => a.startAt.localeCompare(b.startAt))

          return (
            <div
              key={`col-${employee.id}`}
              className={`staff-col${off ? ' staff-col--off' : ''}`}
              style={{ height: totalHeight }}
              onClick={(event) => handleColumnClick(employee, event)}
              role="presentation"
            >
              {off ? (
                <span className="staff-col__off-label">
                  <CalendarOff size={10} />
                  {branchClosed ? (holiday ? 'Salon holiday' : 'Salon closed') : 'Weekly off'}
                </span>
              ) : null}

              {items.map((appointment) => {
                const start = new Date(appointment.startAt)
                const startMinutes = start.getHours() * 60 + start.getMinutes()
                const top = (startMinutes - gridStart) * PX_PER_MINUTE
                const height = Math.max(24, appointment.durationMinutes * PX_PER_MINUTE - 2)
                const compact = height < 58
                const meta = statusMeta(appointment.status)
                const serviceLabel = appointment.items.map((item) => item.name).join(' · ')

                return (
                  <button
                    key={appointment.id}
                    type="button"
                    className={`appt${appointment.status === 'CANCELLED' ? ' appt--cancelled' : ''}${
                      appointment.status === 'COMPLETED' ? ' appt--completed' : ''
                    }${compact ? ' appt--compact' : ''}`}
                    style={{
                      top,
                      height,
                      ['--accent' as string]:
                        appointment.status === 'CANCELLED' ? '#b4483c' : employee.color,
                    }}
                    onClick={(event) => {
                      event.stopPropagation()
                      onAppointmentClick(appointment)
                    }}
                    title={`${appointment.customerName} · ${serviceLabel} · ${meta.label}`}
                  >
                    <span className="appt__time">
                      <Clock size={9} />
                      {timeLabel(appointment.startAt)} · {durationLabel(appointment.durationMinutes)}
                    </span>
                    <span className="appt__name">{appointment.customerName}</span>
                    <span className="appt__svc">{serviceLabel}</span>
                    <span className="appt__status" />
                  </button>
                )
              })}
            </div>
          )
        })}

        {showNow ? (
          <div className="cal-now" aria-hidden="true">
            <div
              className="cal-now__line"
              style={{ top: (nowMinutes - gridStart) * PX_PER_MINUTE }}
            >
              <span className="cal-now__time">{format(now, 'h:mm a')}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function CalendarHeading({ date, branch }: { date: Date; branch: Branch }) {
  return (
    <div className="cal-toolbar__title">
      <span className="cal-toolbar__date">{formatDayTitle(date)}</span>
      <span className="cal-toolbar__meta">
        Open {timeLabel(`2000-01-01T${branch.openingTime.slice(0, 5)}`)} –{' '}
        {timeLabel(`2000-01-01T${branch.closingTime.slice(0, 5)}`)} · {branch.staffCount} team members
      </span>
    </div>
  )
}
