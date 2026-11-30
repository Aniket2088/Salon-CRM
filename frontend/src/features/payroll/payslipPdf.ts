import { format, parseISO } from 'date-fns'
import type { Payslip } from './types'

/** The built-in PDF fonts have no rupee glyph, so the PDF uses "Rs.". */
const rs = (value: number) =>
  `Rs. ${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export async function downloadPayslipPdf(slip: Payslip, branchName: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  const month = format(parseISO(`${slip.payMonth}-01`), 'MMMM yyyy')

  doc.setFont('helvetica', 'bold').setFontSize(15).text(branchName.replace('—', '-'), 14, 18)
  doc.setFontSize(11).text(`Payslip - ${month}`, 14, 26)
  doc.setFont('helvetica', 'normal').setFontSize(9.5)
  doc.text(
    [
      `Employee: ${slip.name} (${slip.code})`,
      `Designation: ${slip.designation ?? '-'}`,
      `Deductible days: ${slip.deductionDays}`,
      `Bank: ${slip.bankName ?? '-'}  A/c: ${slip.accountNumber ? `XXXX${slip.accountNumber.slice(-4)}` : '-'}`,
    ],
    14,
    35,
  )

  const earnings: [string, number][] = [
    ['Basic', slip.basic],
    ['HRA', slip.hra],
    ['Allowances', slip.allowances],
    ['Commission', slip.commission],
  ]
  const deductions: [string, number][] = [
    ['Attendance', slip.attendanceDeduction],
    ['Provident fund', slip.pf],
    ['ESI', slip.esi],
    ['Professional tax', slip.professionalTax],
    ['Loan instalment', slip.loanDeduction],
  ]
  autoTable(doc, {
    startY: 58,
    head: [['Earnings', 'Amount', 'Deductions', 'Amount']],
    body: deductions.map(([label, value], i) => [
      earnings[i]?.[0] ?? '',
      earnings[i] ? rs(earnings[i][1]) : '',
      label,
      rs(value),
    ]),
    foot: [['Gross earnings', rs(slip.gross), 'Total deductions', rs(slip.totalDeductions)]],
    styles: { fontSize: 9.5 },
    headStyles: { fillColor: [33, 26, 21] },
    footStyles: { fillColor: [244, 234, 216], textColor: [33, 26, 21] },
    didDrawPage: ({ cursor }) => {
      const y = (cursor?.y ?? 120) + 12
      doc.setFont('helvetica', 'bold').setFontSize(13).text(`Net pay: ${rs(slip.netPay)}`, 14, y)
      doc.setFont('helvetica', 'normal').setFontSize(8.5)
      doc.text('This is a computer-generated payslip.', 14, y + 10)
    },
  })
  doc.save(`payslip-${slip.code}-${slip.payMonth}.pdf`)
}