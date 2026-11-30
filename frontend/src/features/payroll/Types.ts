export interface SalaryRow {
  employeeId: number
  name: string
  code: string
  designation?: string
  configured: boolean
  basic: number
  hra: number
  allowances: number
  pf: number
  esi: number
  professionalTax: number
  commissionPercent: number
  bankName?: string
  accountNumber?: string
  ifsc?: string
}

export type Mark = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'PAID_LEAVE' | 'UNPAID_LEAVE'

export interface AttendanceRow {
  employeeId: number
  name: string
  code: string
  weeklyOff: boolean
  locked: boolean
  status?: Mark | null
}

export interface Rule {
  dayDivisor: number
  absentFactor: number
  halfDayFactor: number
}

export interface DeductionRow {
  employeeId: number
  name: string
  present: number
  halfDays: number
  absent: number
  paidLeave: number
  unpaidLeave: number
  deductionDays: number
  amount: number
}

export interface DeductionReport {
  rule: Rule
  rows: DeductionRow[]
}

export interface LoanRow {
  id: number
  employeeId: number
  employeeName: string
  principal: number
  emi: number
  balance: number
  startMonth: string
  closed: boolean
  note?: string
}

export interface CommissionRow {
  employeeId: number
  name: string
  bills: number
  revenue: number
  ratePercent: number
  amount: number
}

export interface Payslip {
  id: number
  employeeId: number
  name: string
  code: string
  designation?: string
  payMonth: string
  status: 'DRAFT' | 'FINALIZED' | 'PAID'
  deductionDays: number
  basic: number
  hra: number
  allowances: number
  commission: number
  gross: number
  attendanceDeduction: number
  pf: number
  esi: number
  professionalTax: number
  loanDeduction: number
  totalDeductions: number
  netPay: number
  bankName?: string
  accountNumber?: string
  ifsc?: string
}

export interface ProcessResult {
  payslips: Payslip[]
  warnings: string[]
}

export interface BillRow {
  id: number
  code: string
  date: string
  client: string
  stylist: string
  services: string
  gross: number
  discount: number
  net: number
}