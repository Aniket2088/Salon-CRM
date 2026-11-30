import { useEffect, useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  Search,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import type {
  Appointment,
  AppointmentSource,
  Branch,
  Customer,
  Employee,
  Service,
  ServiceCategory,
} from '../../types'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import {
  categoryLabel,
  durationLabel,
  formatDateInput,
  money,
  timeLabel,
} from '../../lib/format'
import { Avatar, Modal, ModalClose, Spinner } from '../../components/ui'

interface BookingModalProps {
  branch: Branch
  employees: Employee[]
  services: Service[]
  appointment?: Appointment | null
  prefillEmployeeId?: number
  prefillStart?: Date
  onClose: () => void
  onSaved: (appointment: Appointment, mode: 'created' | 'updated') => void
}

const SOURCES: AppointmentSource[] = ['PHONE', 'WALK_IN', 'ONLINE', 'REFERRAL', 'REPEAT']

const SOURCE_LABEL: Record<AppointmentSource, string> = {
  PHONE: 'Phone call',
  WALK_IN: 'Walk-in',
  ONLINE: 'Online',
  REFERRAL: 'Referral',
  REPEAT: 'Repeat client',
}

const CATEGORIES: Array<'ALL' | ServiceCategory> = [
  'ALL',
  'HAIR',
  'SKIN',
  'NAILS',
  'MAKEUP',
  'SPA',
  'BRIDAL',
  'GROOMING',
]

export function BookingModal({
  branch,
  employees,
  services,
  appointment,
  prefillEmployeeId,
  prefillStart,
  onClose,
  onSaved,
}: BookingModalProps) {
  const { push } = useToast()
  const editing = Boolean(appointment)

  const initialStart = appointment ? parseISO(appointment.startAt) : prefillStart ?? new Date()
  const [employeeId, setEmployeeId] = useState<number>(
    appointment?.employeeId ?? prefillEmployeeId ?? employees[0]?.id ?? 0,
  )
  const [dateStr, setDateStr] = useState(formatDateInput(initialStart))
  const [timeStr, setTimeStr] = useState(format(initialStart, 'HH:mm'))
  const [serviceIds, setServiceIds] = useState<number[]>(
    appointment?.items
      .map((item) => item.serviceId)
      .filter((id): id is number => id !== null) ?? [],
  )
  const [customerId, setCustomerId] = useState<number | null>(appointment?.customerId ?? null)
  const [customerName, setCustomerName] = useState(appointment?.customerName ?? '')
  const [customerMobile, setCustomerMobile] = useState(appointment?.customerMobile ?? '')
  const [customerVisits, setCustomerVisits] = useState(appointment?.customerVisits ?? 0)
  const [guestName, setGuestName] = useState(
    appointment && !appointment.customerId ? appointment.customerName : '',
  )
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Customer[]>([])
  const [searching, setSearching] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [showNewClient, setShowNewClient] = useState(false)
  const [clientForm, setClientForm] = useState({ firstName: '', lastName: '', mobile: '' })
  const [clientError, setClientError] = useState<string | null>(null)
  const [savingClient, setSavingClient] = useState(false)
  const [notes, setNotes] = useState(appointment?.notes ?? '')
  const [discount, setDiscount] = useState(String(appointment?.discount ?? 0))
  const [source, setSource] = useState<AppointmentSource>(appointment?.source ?? 'PHONE')
  const [serviceQuery, setServiceQuery] = useState('')
  const [category, setCategory] = useState<'ALL' | ServiceCategory>('ALL')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!showResults) return
    let cancelled = false
    const handle = window.setTimeout(async () => {
      setSearching(true)
      try {
        const data = await api<Customer[]>(
          `/api/customers?q=${encodeURIComponent(query.trim())}&branchId=${branch.id}`,
        )
        if (!cancelled) setResults(data)
      } catch {
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 220)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [query, showResults, branch.id])

  const selectedServices = useMemo(
    () => services.filter((service) => serviceIds.includes(service.id)),
    [services, serviceIds],
  )
  const duration = selectedServices.reduce((sum, service) => sum + service.durationMinutes, 0)
  const subtotal = selectedServices.reduce((sum, service) => sum + Number(service.price), 0)
  const discountValue = Math.max(0, Math.min(Number(discount) || 0, subtotal))
  const payable = subtotal - discountValue

  const startDate = useMemo(() => new Date(`${dateStr}T${timeStr}:00`), [dateStr, timeStr])
  const endDate = useMemo(
    () => new Date(startDate.getTime() + Math.max(duration, 0) * 60_000),
    [startDate, duration],
  )

  const openMinutes = Number(branch.openingTime.slice(0, 2)) * 60 + Number(branch.openingTime.slice(3, 5))
  const closeMinutes = Number(branch.closingTime.slice(0, 2)) * 60 + Number(branch.closingTime.slice(3, 5))
  const outsideHours = useMemo(() => {
    if (!Number.isFinite(startDate.getTime())) return false
    const startMinutes = startDate.getHours() * 60 + startDate.getMinutes()
    const endMinutes = endDate.getHours() * 60 + endDate.getMinutes() + (endDate.getDate() !== startDate.getDate() ? 24 * 60 : 0)
    return startMinutes < openMinutes || endMinutes > closeMinutes
  }, [startDate, endDate, openMinutes, closeMinutes])

  const timeOptions = useMemo(() => {
    const options: { value: string; label: string }[] = []
    for (let minute = openMinutes; minute <= closeMinutes - 15; minute += branch.slotMinutes || 15) {
      const hours = String(Math.floor(minute / 60)).padStart(2, '0')
      const mins = String(minute % 60).padStart(2, '0')
      const date = new Date()
      date.setHours(Math.floor(minute / 60), minute % 60, 0, 0)
      options.push({ value: `${hours}:${mins}`, label: format(date, 'h:mm a') })
    }
    if (!options.some((option) => option.value === timeStr)) {
      const date = parseISO(`${dateStr}T${timeStr}:00`)
      if (Number.isFinite(date.getTime())) {
        options.push({ value: timeStr, label: format(date, 'h:mm a') })
      }
    }
    return options
  }, [openMinutes, closeMinutes, branch.slotMinutes, timeStr, dateStr])

  const filteredServices = useMemo(() => {
    const needle = serviceQuery.trim().toLowerCase()
    return services.filter((service) => {
      if (category !== 'ALL' && service.category !== category) return false
      if (!needle) return true
      return (
        service.name.toLowerCase().includes(needle) ||
        categoryLabel(service.category).toLowerCase().includes(needle)
      )
    })
  }, [services, serviceQuery, category])

  const toggleService = (id: number) => {
    setServiceIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  const chooseCustomer = (customer: Customer) => {
    setCustomerId(customer.id)
    setCustomerName(customer.fullName)
    setCustomerMobile(customer.mobile)
    setCustomerVisits(customer.totalVisits)
    setQuery('')
    setShowResults(false)
  }

  const clearCustomer = () => {
    setCustomerId(null)
    setCustomerName('')
    setCustomerMobile('')
    setCustomerVisits(0)
  }

  const createClient = async () => {
    setClientError(null)
    if (!clientForm.firstName.trim() || !clientForm.mobile.trim()) {
      setClientError('First name and mobile number are required.')
      return
    }
    setSavingClient(true)
    try {
      const created = await api<Customer>('/api/customers', {
        method: 'POST',
        body: JSON.stringify({
          firstName: clientForm.firstName.trim(),
          lastName: clientForm.lastName.trim() || undefined,
          mobile: clientForm.mobile.trim(),
          branchId: branch.id,
        }),
      })
      chooseCustomer(created)
      setShowNewClient(false)
      setClientForm({ firstName: '', lastName: '', mobile: '' })
      push(`${created.fullName} added to your clients.`, 'success')
    } catch (err) {
      setClientError(err instanceof ApiError ? err.message : 'Could not add this client.')
    } finally {
      setSavingClient(false)
    }
  }

  const submit = async () => {
    setError(null)
    if (!employeeId) {
      setError('Choose a stylist for this appointment.')
      return
    }
    if (serviceIds.length === 0) {
      setError('Select at least one service.')
      return
    }
    if (Number.isNaN(startDate.getTime())) {
      setError('Choose a valid date and start time.')
      return
    }
    if (outsideHours) {
      setError(
        `This appointment falls outside opening hours (${timeLabel(
          `2000-01-01T${branch.openingTime.slice(0, 5)}`,
        )} – ${timeLabel(`2000-01-01T${branch.closingTime.slice(0, 5)}`)}).`,
      )
      return
    }

    const payload = {
      branchId: branch.id,
      employeeId,
      customerId: customerId ?? undefined,
      guestName: customerId ? undefined : guestName.trim() || undefined,
      guestMobile: customerId ? undefined : customerMobile.trim() || undefined,
      startAt: `${dateStr}T${timeStr}:00`,
      serviceIds,
      status: appointment?.status ?? 'BOOKED',
      source,
      notes: notes.trim() || undefined,
      discount: discountValue,
    }

    setSaving(true)
    try {
      const saved = editing
        ? await api<Appointment>(`/api/appointments/${appointment!.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await api<Appointment>('/api/appointments', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
      onSaved(saved, editing ? 'updated' : 'created')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save this appointment.')
    } finally {
      setSaving(false)
    }
  }

  const selectedEmployee = employees.find((employee) => employee.id === employeeId)

  return (
    <Modal onClose={onClose} labelledBy="booking-title">
      <div className="modal__head">
        <div>
          <div className="modal__title" id="booking-title">
            {editing ? 'Edit appointment' : 'New appointment'}
          </div>
          <div className="modal__sub">
            {branch.name} · conflict-aware booking · times in IST
          </div>
        </div>
        <ModalClose onClose={onClose} />
      </div>

      <div className="modal__body">
        <div className="modal__grid">
          <div className="stack" style={{ gap: 18 }}>
          {error ? (
            <div className="alert alert--error" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          ) : null}

          <section>
            <div className="section-label">
              <span>Client</span>
              {customerId ? <span className="section-label__count">Selected</span> : null}
            </div>

            {customerId ? (
              <div className="selected-client">
                <Avatar name={customerName} color="#b9935c" size={36} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="selected-client__name">{customerName}</div>
                  <div className="selected-client__meta">
                    {customerMobile}
                    {customerVisits > 0 ? ` · ${customerVisits} visits` : ' · first visit'}
                  </div>
                </div>
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearCustomer}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <div className="combo">
                  <div className="input-icon">
                    <Search size={15} />
                    <input
                      className="input"
                      placeholder="Search client by name or mobile"
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value)
                        setShowResults(true)
                      }}
                      onFocus={() => setShowResults(true)}
                      onBlur={() => window.setTimeout(() => setShowResults(false), 160)}
                      autoComplete="off"
                    />
                  </div>
                  {showResults ? (
                    <div
                      className="combo__pop"
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      {searching ? (
                        <div className="combo__empty">Searching clients…</div>
                      ) : results.length > 0 ? (
                        results.map((customer) => (
                          <button
                            key={customer.id}
                            type="button"
                            className="combo__option"
                            onClick={() => chooseCustomer(customer)}
                          >
                            <Avatar name={customer.fullName} color="#c2a883" size={28} />
                            <span style={{ minWidth: 0 }}>
                              <span className="combo__name" style={{ display: 'block' }}>
                                {customer.fullName}
                              </span>
                              <span className="combo__meta" style={{ display: 'block' }}>
                                {customer.mobile} · {customer.totalVisits} visits
                              </span>
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="combo__empty">No matching client — add them below.</div>
                      )}
                      <div className="menu-divider" />
                      <button
                        type="button"
                        className="combo__option"
                        onClick={() => {
                          setShowNewClient(true)
                          setShowResults(false)
                        }}
                      >
                        <UserPlus size={15} />
                        <span className="combo__name">Add a new client</span>
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
                  <span className="field__hint">No client record? Book a walk-in guest.</span>
                  <button
                    type="button"
                    className="link"
                    onClick={() => setShowNewClient((open) => !open)}
                  >
                    {showNewClient ? 'Hide new client form' : '+ New client'}
                  </button>
                </div>

                {showNewClient ? (
                  <div
                    style={{
                      marginTop: 10,
                      padding: 12,
                      border: '1px solid var(--line)',
                      borderRadius: 11,
                      background: '#fffdf8',
                    }}
                  >
                    <div className="form-grid" style={{ gap: 10 }}>
                      <div className="field">
                        <label className="field__label" htmlFor="nc-first">
                          First name
                        </label>
                        <input
                          id="nc-first"
                          className="input"
                          value={clientForm.firstName}
                          onChange={(event) =>
                            setClientForm({ ...clientForm, firstName: event.target.value })
                          }
                          placeholder="Aarohi"
                        />
                      </div>
                      <div className="field">
                        <label className="field__label" htmlFor="nc-last">
                          Last name
                        </label>
                        <input
                          id="nc-last"
                          className="input"
                          value={clientForm.lastName}
                          onChange={(event) =>
                            setClientForm({ ...clientForm, lastName: event.target.value })
                          }
                          placeholder="Deshpande"
                        />
                      </div>
                      <div className="field span-2">
                        <label className="field__label" htmlFor="nc-mobile">
                          Mobile
                        </label>
                        <input
                          id="nc-mobile"
                          className="input"
                          value={clientForm.mobile}
                          onChange={(event) =>
                            setClientForm({ ...clientForm, mobile: event.target.value })
                          }
                          placeholder="+91 98XXX XXXXX"
                        />
                      </div>
                    </div>
                    {clientError ? (
                      <div className="alert alert--error" style={{ marginTop: 10 }}>
                        <AlertCircle size={14} />
                        <span>{clientError}</span>
                      </div>
                    ) : null}
                    <div className="row" style={{ marginTop: 10, justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setShowNewClient(false)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={createClient}
                        disabled={savingClient}
                      >
                        {savingClient ? <Spinner /> : <UserPlus size={13} />}
                        Save client
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="field" style={{ marginTop: 10 }}>
                    <label className="field__label" htmlFor="guest-name">
                      Walk-in guest name <span style={{ textTransform: 'none', fontWeight: 400 }}>(optional)</span>
                    </label>
                    <input
                      id="guest-name"
                      className="input"
                      value={guestName}
                      onChange={(event) => setGuestName(event.target.value)}
                      placeholder="Guest name"
                    />
                  </div>
                )}
              </>
            )}
          </section>

          <section>
            <div className="section-label">
              <span>When &amp; who</span>
            </div>
            <div className="form-grid">
              <div className="field">
                <label className="field__label" htmlFor="booking-date">
                  Date
                </label>
                <input
                  id="booking-date"
                  type="date"
                  className="input"
                  value={dateStr}
                  onChange={(event) => setDateStr(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="booking-time">
                  Start time
                </label>
                <select
                  id="booking-time"
                  className="select"
                  value={timeStr}
                  onChange={(event) => setTimeStr(event.target.value)}
                >
                  {timeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="booking-stylist">
                  Stylist
                </label>
                <select
                  id="booking-stylist"
                  className="select"
                  value={employeeId}
                  onChange={(event) => setEmployeeId(Number(event.target.value))}
                >
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name} · {employee.designation}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="booking-source">
                  Booking source
                </label>
                <select
                  id="booking-source"
                  className="select"
                  value={source}
                  onChange={(event) => setSource(event.target.value as AppointmentSource)}
                >
                  {SOURCES.map((entry) => (
                    <option key={entry} value={entry}>
                      {SOURCE_LABEL[entry]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section>
            <div className="section-label">
              <span>Services</span>
              <span className="section-label__count">
                {serviceIds.length} selected · {durationLabel(duration)}
              </span>
            </div>

            {selectedServices.length > 0 ? (
              <div className="chips" style={{ marginTop: 0, marginBottom: 8 }}>
                {selectedServices.map((service) => (
                  <span className="chip" key={service.id}>
                    {service.name}
                    <button
                      type="button"
                      aria-label={`Remove ${service.name}`}
                      onClick={() => toggleService(service.id)}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="picker">
              <div className="picker__search">
                <div className="row" style={{ gap: 6 }}>
                  <div className="input-icon grow">
                    <Search size={14} />
                    <input
                      className="input"
                      style={{ height: 36, fontSize: 12.5 }}
                      placeholder="Search services…"
                      value={serviceQuery}
                      onChange={(event) => setServiceQuery(event.target.value)}
                    />
                  </div>
                  <select
                    className="select"
                    style={{ height: 36, width: 150, fontSize: 12 }}
                    value={category}
                    onChange={(event) => setCategory(event.target.value as 'ALL' | ServiceCategory)}
                    aria-label="Filter by category"
                  >
                    {CATEGORIES.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry === 'ALL' ? 'All categories' : categoryLabel(entry)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="picker__list">
                {filteredServices.length === 0 ? (
                  <div className="picker__empty">No services match this search.</div>
                ) : (
                  filteredServices.map((service) => {
                    const on = serviceIds.includes(service.id)
                    return (
                      <button
                        key={service.id}
                        type="button"
                        className={`pick-row${on ? ' pick-row--on' : ''}`}
                        onClick={() => toggleService(service.id)}
                      >
                        <span className="pick-row__check">{on ? <Check size={11} /> : null}</span>
                        <span style={{ minWidth: 0 }}>
                          <span className="pick-row__name" style={{ display: 'block' }}>
                            {service.name}
                          </span>
                          <span className="pick-row__meta" style={{ display: 'block' }}>
                            {categoryLabel(service.category)} · {durationLabel(service.durationMinutes)}
                          </span>
                        </span>
                        <span className="pick-row__price">{money(service.price)}</span>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </section>

          <section>
            <div className="field">
              <label className="field__label" htmlFor="booking-notes">
                Front desk notes
              </label>
              <textarea
                id="booking-notes"
                className="textarea"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Preferences, allergies, references…"
              />
            </div>
          </section>
        </div>

        <aside className="summary">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="summary__title">Summary</span>
            <span className="badge badge--gold badge--plain">
              {editing ? appointment?.code : 'New'}
            </span>
          </div>

          <div className="summary__list">
            <div className="summary__line">
              <span>
                <CalendarDays size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                Date
              </span>
              <span>{format(parseISO(dateStr), 'EEE, d MMM yyyy')}</span>
            </div>
            <div className="summary__line">
              <span>
                <Clock size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                Time
              </span>
              <span>
                {timeLabel(startDate)} – {format(endDate, 'h:mm a')}
              </span>
            </div>
            <div className="summary__line">
              <span>
                <UserRound size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                Stylist
              </span>
              <span>{selectedEmployee?.name ?? 'Select stylist'}</span>
            </div>
            <div className="summary__line">
              <span>Client</span>
              <span>{customerId ? customerName : guestName.trim() || 'Walk-in guest'}</span>
            </div>
          </div>

          {selectedServices.length > 0 ? (
            <div className="summary__items">
              {selectedServices.map((service) => (
                <div className="summary__item" key={service.id}>
                  <span className="summary__item-name">
                    {service.name}
                    <span style={{ color: '#a99c8d' }}> · {service.durationMinutes}m</span>
                  </span>
                  <span className="summary__item-price">{money(service.price)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="summary__items">
              <span style={{ fontSize: 11.5, color: '#a99c8d' }}>
                Pick services to see duration and pricing.
              </span>
            </div>
          )}

          <div className="summary__total">
            <div className="summary__line">
              <span>Services total</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="field" style={{ gap: 5 }}>
              <label className="field__label" htmlFor="booking-discount">
                Discount (₹)
              </label>
              <input
                id="booking-discount"
                className="input"
                style={{ height: 36 }}
                inputMode="numeric"
                value={discount}
                onChange={(event) => setDiscount(event.target.value.replace(/[^\d.]/g, ''))}
              />
            </div>
            <div className="summary__payable">
              <span>Payable</span>
              <b>{money(payable)}</b>
            </div>
            {duration > 0 ? (
              <div>
                <span className="summary__duration">
                  <Clock size={11} /> {durationLabel(duration)} in chair
                </span>
              </div>
            ) : null}
            {outsideHours ? (
              <div className="alert alert--warn" style={{ padding: '8px 10px', fontSize: 11.5 }}>
                <AlertCircle size={13} />
                <span>Runs outside opening hours — adjust the start time.</span>
              </div>
            ) : null}
          </div>
        </aside>
        </div>
      </div>

      <div className="modal__foot">
        <span className="modal__foot-note">
          {editing
            ? 'Changes update the live calendar immediately.'
            : 'The slot is held only after you confirm.'}
        </span>
        <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={submit} disabled={saving}>
          {saving ? <Spinner /> : <Check size={15} />}
          {editing ? 'Save changes' : 'Confirm appointment'}
        </button>
      </div>
    </Modal>
  )
}
