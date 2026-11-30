import { useEffect, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Pencil, Plus } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, Modal, ModalClose, Spinner } from '../../components/ui'
import { DataTable, amount, rupee, sum, text, useAction, useData, type Column, type TabProps } from './shared'
import type { AttendanceRow, DeductionReport, DeductionRow, LoanRow, Mark, Rule, SalaryRow } from './types'

const MARKS: Record<Mark, string> = {
  PRESENT: 'Present',
  HALF_DAY: 'Half day',
  ABSENT: 'Absent',
  PAID_LEAVE: 'Paid leave',
  UNPAID_LEAVE: 'Unpaid leave',
}

export function AttendanceTab({ branchId }: TabProps) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const [date, setDate] = useState(today)
  const { data, error, setData } = useData<AttendanceRow[]>(`/api/payroll/attendance?branchId=${branchId}&date=${date}`)
  const [edits, setEdits] = useState<Record<number, Mark | ''>>({})
  const { busy, run } = useAction()
  useEffect(() => setEdits({}), [date, branchId])

  const dirty = Object.keys(edits).length > 0
  const save = () =>
    run(async () => {
      const marks = Object.entries(edits).map(([id, status]) => ({ employeeId: Number(id), status: status || null }))
      setData(await api<AttendanceRow[]>(`/api/payroll/attendance?branchId=${branchId}&date=${date}`, {
        method: 'PUT',
        body: JSON.stringify({ marks }),
      }))
      setEdits({})
    }, 'Attendance saved.')

  const columns: Column<AttendanceRow>[] = [
    text('Team member', (r) => r.name),
    text('Code', (r) => r.code),
    { title: 'Day', cell: (r) => (r.weeklyOff ? <span className="badge badge--muted">Weekly off</span> : 'Working') },
    {
      title: 'Attendance',
      cell: (r) => (
        <select
          className="select pay-select"
          aria-label={`Attendance for ${r.name}`}
          disabled={r.locked || busy}
          value={edits[r.employeeId] ?? r.status ?? ''}
          onChange={(e) => setEdits({ ...edits, [r.employeeId]: e.target.value as Mark | '' })}
        >
          <option value="">Not marked</option>
          {Object.entries(MARKS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      ),
    },
  ]

  return (
    <>
      <div className="pay-bar">
        <input type="date" className="input pay-date" max={today} value={date} aria-label="Attendance date"
          onChange={(e) => e.target.value && setDate(e.target.value)} />
        <span className="pay-note">Unmarked days are paid.</span>
        <div className="pay-bar__actions">
          <button type="button" className="btn btn--ghost btn--sm" disabled={!data || date > today}
            onClick={() => data && setEdits(Object.fromEntries(
              data.filter((r) => !r.locked && !r.weeklyOff && !(edits[r.employeeId] ?? r.status))
                .map((r) => [r.employeeId, 'PRESENT' as Mark])
                .concat(Object.entries(edits).filter(([, v]) => v).map(([k, v]) => [Number(k), v as Mark])),
            ))}>
            Mark rest present
          </button>
          <button type="button" className="btn btn--primary btn--sm" disabled={!dirty || busy} onClick={() => void save()}>
            {busy ? <Spinner /> : null}Save attendance
          </button>
        </div>
      </div>
      <DataTable rows={data} error={error} columns={columns} rowKey={(r) => r.employeeId} empty="No team members in this branch" />
    </>
  )
}

export function DeductionTab({ branchId, month }: TabProps) {
  const query = `branchId=${branchId}&month=${month}`
  const { data, error, setData } = useData<DeductionReport>(`/api/payroll/deductions?${query}`)
  const [rule, setRule] = useState<Rule | null>(null)
  const { busy, run } = useAction()
  useEffect(() => setRule(data?.rule ?? null), [data])

  const save = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      setData(await api<DeductionReport>(`/api/payroll/deductions/rule?${query}`, {
        method: 'PUT',
        body: JSON.stringify(rule),
      }))
    }, 'Deduction rule saved.')
  }

  const field = (label: string, key: keyof Rule, max: number, step: number) => (
    <label className="field">
      <span className="field__label">{label}</span>
      <input type="number" className="input" required min={0} max={max} step={step} value={rule?.[key] ?? ''}
        onChange={(e) => rule && setRule({ ...rule, [key]: Number(e.target.value) })} />
    </label>
  )

  return (
    <>
      <form className="pay-bar pay-bar--form" onSubmit={save}>
        {field('Per-day divisor (0 = days in month)', 'dayDivisor', 31, 1)}
        {field('Days cut per absence', 'absentFactor', 3, 0.25)}
        {field('Days cut per half day', 'halfDayFactor', 1, 0.25)}
        <button type="submit" className="btn btn--ghost" disabled={!rule || busy}>Save rule</button>
      </form>
      <DataTable<DeductionRow>
        rows={data?.rows}
        error={error}
        rowKey={(r) => r.employeeId}
        empty="No team members in this branch"
        columns={[
          text('Team member', (r) => r.name),
          text('Present', (r) => r.present, true),
          text('Half days', (r) => r.halfDays, true),
          text('Absent', (r) => r.absent, true),
          text('Paid leave', (r) => r.paidLeave, true),
          text('Unpaid leave', (r) => r.unpaidLeave, true),
          text('Days cut', (r) => r.deductionDays, true),
          amount('Deduction', (r) => r.amount),
        ]}
      />
    </>
  )
}

const MONEY_FIELDS = [
  ['basic', 'Basic'],
  ['hra', 'HRA'],
  ['allowances', 'Allowances'],
  ['pf', 'PF deduction'],
  ['esi', 'ESI deduction'],
  ['professionalTax', 'Professional tax'],
  ['commissionPercent', 'Commission %'],
] as const

const BANK_FIELDS = [
  ['bankName', 'Bank name', 80],
  ['accountNumber', 'Account number', 30],
  ['ifsc', 'IFSC', 15],
] as const

export function SalaryTab({ branchId }: TabProps) {
  const { data, error, reload } = useData<SalaryRow[]>(`/api/payroll/salaries?branchId=${branchId}`)
  const [form, setForm] = useState<SalaryRow | null>(null)
  const { busy, run } = useAction()

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (!form) return
    void run(async () => {
      await api(`/api/payroll/salaries/${form.employeeId}?branchId=${branchId}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      })
      setForm(null)
      await reload()
    }, 'Salary details saved.')
  }

  return (
    <>
      <DataTable<SalaryRow>
        rows={data}
        error={error}
        rowKey={(r) => r.employeeId}
        empty="No team members in this branch"
        columns={[
          text('Team member', (r) => r.name),
          amount('Basic', (r) => r.basic),
          amount('HRA', (r) => r.hra),
          amount('Allowances', (r) => r.allowances),
          amount('Deductions', (r) => Number(r.pf) + Number(r.esi) + Number(r.professionalTax)),
          text('Commission %', (r) => r.commissionPercent, true),
          { title: 'Setup', cell: (r) => <span className={`badge ${r.configured ? 'badge--completed' : 'badge--muted'}`}>{r.configured ? 'Set' : 'Pending'}</span> },
          {
            title: '',
            cell: (r) => (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setForm(r)}>
                <Pencil size={13} />Edit
              </button>
            ),
          },
        ]}
      />
      {form ? (
        <Modal onClose={() => setForm(null)} size="md">
          <form onSubmit={save} className="pay-modal">
            <div className="modal__head">
              <div>
                <div className="modal__title">{form.name}</div>
                <div className="modal__sub">Monthly salary details</div>
              </div>
              <ModalClose onClose={() => setForm(null)} />
            </div>
            <div className="modal__body pay-grid">
              {MONEY_FIELDS.map(([key, label]) => (
                <label className="field" key={key}>
                  <span className="field__label">{label}</span>
                  <input type="number" className="input" required min={0} step="0.01"
                    max={key === 'commissionPercent' ? 100 : 9999999} value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} />
                </label>
              ))}
              {BANK_FIELDS.map(([key, label, length]) => (
                <label className="field" key={key}>
                  <span className="field__label">{label}</span>
                  <input className="input" maxLength={length} value={form[key] ?? ''}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                </label>
              ))}
            </div>
            <div className="modal__foot">
              <button type="button" className="btn btn--ghost" onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? <Spinner /> : null}Save</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  )
}

export function LoanTab({ branchId, month }: TabProps) {
  const loans = useData<LoanRow[]>(`/api/payroll/loans?branchId=${branchId}`)
  const staff = useData<SalaryRow[]>(`/api/payroll/salaries?branchId=${branchId}`)
  const blank = { employeeId: '', principal: '', emi: '', startMonth: month, note: '' }
  const [form, setForm] = useState<typeof blank | null>(null)
  const [closing, setClosing] = useState<LoanRow | null>(null)
  const { busy, run } = useAction()

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (!form) return
    void run(async () => {
      await api(`/api/payroll/loans?branchId=${branchId}`, { method: 'POST', body: JSON.stringify(form) })
      setForm(null)
      await loans.reload()
    }, 'Loan added.')
  }

  return (
    <>
      <div className="pay-bar">
        <span className="pay-note">Outstanding: {rupee(sum((loans.data ?? []).filter((l) => !l.closed), (l) => l.balance))}</span>
        <div className="pay-bar__actions">
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setForm(blank)}><Plus size={14} />New loan</button>
        </div>
      </div>
      <DataTable<LoanRow>
        rows={loans.data}
        error={loans.error}
        rowKey={(r) => r.id}
        empty="No loans recorded"
        columns={[
          text('Team member', (r) => r.employeeName),
          amount('Loan', (r) => r.principal),
          amount('EMI', (r) => r.emi),
          amount('Balance', (r) => r.balance),
          text('From', (r) => r.startMonth),
          text('Note', (r) => r.note ?? '—'),
          {
            title: 'Status',
            cell: (r) => r.closed ? <span className="badge badge--muted">Closed</span> : (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setClosing(r)}>Close loan</button>
            ),
          },
        ]}
      />
      {form ? (
        <Modal onClose={() => setForm(null)} size="md">
          <form onSubmit={save} className="pay-modal">
            <div className="modal__head">
              <div className="modal__title">New loan</div>
              <ModalClose onClose={() => setForm(null)} />
            </div>
            <div className="modal__body pay-grid">
              <label className="field">
                <span className="field__label">Team member</span>
                <select className="select" required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
                  <option value="">Select</option>
                  {staff.data?.map((s) => <option key={s.employeeId} value={s.employeeId}>{s.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field__label">Loan amount</span>
                <input type="number" className="input" required min={1} step="0.01" value={form.principal} onChange={(e) => setForm({ ...form, principal: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">Monthly EMI</span>
                <input type="number" className="input" required min={1} max={form.principal || undefined} step="0.01" value={form.emi} onChange={(e) => setForm({ ...form, emi: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">Recover from</span>
                <input type="month" className="input" required value={form.startMonth} onChange={(e) => setForm({ ...form, startMonth: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">Note</span>
                <input className="input" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </label>
            </div>
            <div className="modal__foot">
              <button type="button" className="btn btn--ghost" onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? <Spinner /> : null}Add loan</button>
            </div>
          </form>
        </Modal>
      ) : null}
      {closing ? (
        <ConfirmDialog
          title="Close this loan?"
          message={`${closing.employeeName} still owes ${rupee(closing.balance)}. It will no longer be recovered from salary.`}
          confirmLabel="Close loan"
          busy={busy}
          onCancel={() => setClosing(null)}
          onConfirm={() => void run(async () => {
            await api(`/api/payroll/loans/${closing.id}/close?branchId=${branchId}`, { method: 'POST' })
            setClosing(null)
            await loans.reload()
          }, 'Loan closed.')}
        />
      ) : null}
    </>
  )
}