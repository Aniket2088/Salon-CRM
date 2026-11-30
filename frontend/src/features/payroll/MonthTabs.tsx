import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Calculator, Download, FileText } from 'lucide-react'
import { api } from '../../lib/api'
import { ConfirmDialog, Spinner } from '../../components/ui'
import { DataTable, amount, downloadCsv, rupee, sum, text, useAction, useData, type Column, type TabProps } from './shared'
import { downloadPayslipPdf } from './payslipPdf'
import type { BillRow, CommissionRow, Payslip, ProcessResult } from './types'

function ExportButton<T>({ name, columns, rows }: { name: string; columns: Column<T>[]; rows?: T[] }) {
  return (
    <button type="button" className="btn btn--ghost btn--sm" disabled={!rows?.length} onClick={() => rows && downloadCsv(name, columns, rows)}>
      <Download size={14} />Export CSV
    </button>
  )
}

const commissionColumns: Column<CommissionRow>[] = [
  text('Team member', (r) => r.name),
  text('Bills', (r) => r.bills, true),
  amount('Bill value', (r) => r.revenue),
  text('Rate %', (r) => r.ratePercent, true),
  amount('Commission', (r) => r.amount),
]

/** "Process Commission" and "Commission Report" share one table. */
export function CommissionTab({ branchId, branchCode, month, process }: TabProps & { process: boolean }) {
  const query = `branchId=${branchId}&month=${month}`
  const { data, error, setData } = useData<CommissionRow[]>(`/api/payroll/commissions?${query}`)
  const { busy, run } = useAction()
  return (
    <>
      <div className="pay-bar">
        <span className="pay-note">
          Total {rupee(sum(data ?? [], (r) => r.amount))} on {rupee(sum(data ?? [], (r) => r.revenue))} of completed bills
        </span>
        <div className="pay-bar__actions">
          {process ? (
            <button type="button" className="btn btn--primary btn--sm" disabled={busy}
              onClick={() => void run(async () => {
                setData(await api<CommissionRow[]>(`/api/payroll/commissions/process?${query}`, { method: 'POST' }))
              }, 'Commission processed.')}>
              {busy ? <Spinner /> : <Calculator size={14} />}Process commission
            </button>
          ) : (
            <ExportButton name={`commission-${branchCode}-${month}.csv`} columns={commissionColumns} rows={data} />
          )}
        </div>
      </div>
      <DataTable rows={data} error={error} columns={commissionColumns} rowKey={(r) => r.employeeId}
        empty={process ? 'Not processed yet' : 'No commission processed for this month'} />
    </>
  )
}

const statusBadge = (status: Payslip['status']) => (
  <span className={`badge ${status === 'PAID' ? 'badge--completed' : status === 'FINALIZED' ? 'badge--confirmed' : 'badge--muted'}`}>
    {status === 'PAID' ? 'Paid' : status === 'FINALIZED' ? 'Finalized' : 'Draft'}
  </span>
)

const payColumns: Column<Payslip>[] = [
  text('Team member', (r) => r.name),
  amount('Gross', (r) => r.gross),
  amount('Attendance', (r) => r.attendanceDeduction),
  amount('PF + ESI + PT', (r) => Number(r.pf) + Number(r.esi) + Number(r.professionalTax)),
  amount('Loan', (r) => r.loanDeduction),
  amount('Net pay', (r) => r.netPay),
  { title: 'Status', value: (r) => r.status, cell: (r) => statusBadge(r.status) },
]

export function ProcessPayrollTab({ branchId, month }: TabProps) {
  const query = `branchId=${branchId}&month=${month}`
  const { data, error, setData, reload } = useData<Payslip[]>(`/api/payroll/payslips?${query}`)
  const [warnings, setWarnings] = useState<string[]>([])
  const [confirm, setConfirm] = useState<'finalize' | 'pay' | null>(null)
  const { busy, run } = useAction()
  useEffect(() => {
    setWarnings([])
    setConfirm(null)
  }, [query])

  const has = (status: Payslip['status']) => Boolean(data?.some((r) => r.status === status))

  return (
    <>
      <div className="pay-bar">
        <span className="pay-note">Net payable {rupee(sum(data ?? [], (r) => r.netPay))}</span>
        <div className="pay-bar__actions">
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy}
            onClick={() => void run(async () => {
              const result = await api<ProcessResult>(`/api/payroll/payslips/process?${query}`, { method: 'POST' })
              setData(result.payslips)
              setWarnings(result.warnings)
            }, 'Payroll processed.')}>
            <Calculator size={14} />Process payroll
          </button>
          <button type="button" className="btn btn--primary btn--sm" disabled={busy || !has('DRAFT')} onClick={() => setConfirm('finalize')}>Finalize</button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy || !has('FINALIZED')} onClick={() => setConfirm('pay')}>Mark paid</button>
        </div>
      </div>
      {warnings.length ? (
        <div className="alert alert--warn pay-warn">
          <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      ) : null}
      <DataTable rows={data} error={error} columns={payColumns} rowKey={(r) => r.id} empty="Payroll not processed for this month" />
      {confirm ? (
        <ConfirmDialog
          title={confirm === 'finalize' ? 'Finalize payroll?' : 'Mark salaries as paid?'}
          message={confirm === 'finalize'
            ? `This locks ${month}, including attendance, and deducts loan instalments. It cannot be undone.`
            : 'Do this only after the bank transfer or cash payment is made.'}
          confirmLabel={confirm === 'finalize' ? 'Finalize' : 'Mark paid'}
          tone="primary"
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void run(async () => {
            try {
              setData(await api<Payslip[]>(`/api/payroll/payslips/${confirm}?${query}`, { method: 'POST' }))
              setWarnings([])
            } catch (reason) {
              await reload()
              throw reason
            } finally {
              setConfirm(null)
            }
          }, confirm === 'finalize' ? 'Payroll finalized.' : 'Marked as paid.')}
        />
      ) : null}
    </>
  )
}

export function StatementTab({ branchId, branchName, branchCode, month }: TabProps) {
  const { data, error } = useData<Payslip[]>(`/api/payroll/payslips?branchId=${branchId}&month=${month}`)
  const final = data?.filter((r) => r.status !== 'DRAFT')
  const { busy, run } = useAction()
  const bankColumns: Column<Payslip>[] = [
    text('Employee code', (r) => r.code),
    text('Name', (r) => r.name),
    text('Bank', (r) => r.bankName ?? ''),
    text('Account number', (r) => r.accountNumber ?? ''),
    text('IFSC', (r) => r.ifsc ?? ''),
    text('Amount', (r) => r.netPay),
  ]
  return (
    <>
      <div className="pay-bar">
        <span className="pay-note">Finalized salaries only · {rupee(sum(final ?? [], (r) => r.netPay))}</span>
        <div className="pay-bar__actions">
          <ExportButton name={`salary-statement-${branchCode}-${month}.csv`} columns={payColumns} rows={final} />
          <button type="button" className="btn btn--ghost btn--sm" disabled={!final?.some((r) => r.status === 'FINALIZED' && r.netPay > 0)}
            onClick={() => final && downloadCsv(`bank-advice-${branchCode}-${month}.csv`, bankColumns,
              final.filter((r) => r.status === 'FINALIZED' && r.netPay > 0))}>
            <Download size={14} />Bank advice
          </button>
        </div>
      </div>
      <DataTable rows={final} error={error} rowKey={(r) => r.id} empty="No finalized salaries for this month"
        columns={[
          ...payColumns,
          {
            title: 'Payslip',
            cell: (r) => (
              <button type="button" className="btn btn--ghost btn--sm" disabled={busy}
                onClick={() => void run(() => downloadPayslipPdf(r, branchName), 'Payslip downloaded.')}>
                <FileText size={13} />PDF
              </button>
            ),
          },
        ]} />
    </>
  )
}

const billColumns: Column<BillRow>[] = [
  text('Bill', (r) => r.code),
  text('Date', (r) => format(parseISO(r.date), 'dd-MM-yyyy')),
  text('Client', (r) => r.client),
  text('Stylist', (r) => r.stylist),
  text('Services', (r) => r.services),
  amount('Gross', (r) => r.gross),
  amount('Discount', (r) => r.discount),
  amount('Net', (r) => r.net),
]

export function BillReportTab({ branchId, branchCode, month }: TabProps) {
  const { data, error } = useData<BillRow[]>(`/api/payroll/bills?branchId=${branchId}&month=${month}`)
  const rows = data ?? []
  return (
    <>
      <div className="pay-bar">
        <span className="pay-note">
          {rows.length} completed bills · Gross {rupee(sum(rows, (r) => r.gross))} · Discount {rupee(sum(rows, (r) => r.discount))} · Net {rupee(sum(rows, (r) => r.net))}
        </span>
        <div className="pay-bar__actions">
          <ExportButton name={`monthly-bills-${branchCode}-${month}.csv`} columns={billColumns} rows={data} />
        </div>
      </div>
      <DataTable rows={data} error={error} columns={billColumns} rowKey={(r) => r.id} empty="No completed bills in this month" />
    </>
  )
}