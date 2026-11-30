import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { useAuth } from '../lib/auth'
import { useWorkspace } from '../lib/workspace'
import { EmptyState, Spinner } from '../components/ui'
import { AttendanceTab, DeductionTab, LoanTab, SalaryTab } from '../features/payroll/StaffTabs'
import { BillReportTab, CommissionTab, ProcessPayrollTab, StatementTab } from '../features/payroll/MonthTabs'
import type { TabProps } from '../features/payroll/shared'
import '../features/payroll/payroll.css'

const TABS = [
  { key: 'attendance', label: 'Attendance', month: false, view: (p: TabProps) => <AttendanceTab {...p} /> },
  { key: 'deduction', label: 'Attendance deduction', month: true, view: (p: TabProps) => <DeductionTab {...p} /> },
  { key: 'salary', label: 'Salary details', month: false, view: (p: TabProps) => <SalaryTab {...p} /> },
  { key: 'loans', label: 'Loan details', month: false, view: (p: TabProps) => <LoanTab {...p} /> },
  { key: 'commission', label: 'Process commission', month: true, view: (p: TabProps) => <CommissionTab {...p} process /> },
  { key: 'payroll', label: 'Process payroll', month: true, view: (p: TabProps) => <ProcessPayrollTab {...p} /> },
  { key: 'commission-report', label: 'Commission report', month: true, view: (p: TabProps) => <CommissionTab {...p} process={false} /> },
  { key: 'statement', label: 'Salary statement', month: true, view: (p: TabProps) => <StatementTab {...p} /> },
  { key: 'bills', label: 'Monthly bill report', month: true, view: (p: TabProps) => <BillReportTab {...p} /> },
]

export function PayrollPage() {
  const { branch } = useWorkspace()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'))
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0]

  if (!user || !['OWNER', 'ADMIN', 'MANAGER'].includes(user.role)) {
    return <EmptyState title="Payroll is restricted" text="Ask a manager or the owner for access." />
  }
  if (!branch) {
    return (
      <div className="cal-empty" style={{ minHeight: '50vh' }}>
        <Spinner dark />
      </div>
    )
  }

  return (
    <div className="payroll-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Operations</div>
          <h1 className="page-title">Payroll</h1>
          <div className="page-sub"><span>{branch.name}</span></div>
        </div>
        {tab.month ? (
          <div className="page-actions">
            <input type="month" className="input pay-month" aria-label="Salary month" value={month}
              max={format(new Date(), 'yyyy-MM')} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          </div>
        ) : null}
      </div>

      <div className="tabs pay-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key} onClick={() => setParams({ tab: t.key })}>
            {t.label}
          </button>
        ))}
      </div>

      {/* The key resets forms and unsaved edits when the branch, month or tab changes. */}
      <div className="card card--flush" key={`${branch.id}-${tab.key}-${month}`}>
        {tab.view({ branchId: branch.id, branchName: branch.name, branchCode: branch.code, month })}
      </div>
    </div>
  )
}