import { format, parseISO } from 'date-fns'
import { sourceLabel, statusMeta } from '../../lib/format'
import type { Appointment } from '../../types'
import type { ClientSummary, Invoice } from './types'

type Cell = string | number | null | undefined

const dateText = (value?: string | null) => (value ? format(parseISO(value), 'd MMM yyyy') : '')

/** The built-in PDF fonts have no rupee glyph, so PDFs use "Rs.". */
const rupees = (value: number) =>
  `Rs. ${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fileSafe = (value: string) => value.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()

function csvCell(value: Cell): string {
  let text = String(value ?? '')
  // Stop spreadsheet apps from running typed-in text as a formula (phone numbers stay as they are).
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text) && !/^[+\-]?[\d\s-]+$/.test(text)) {
    text = `'${text}`
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function downloadCsv(filename: string, header: string[], rows: Cell[][]) {
  const csv = `﻿${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** Loaded only when a PDF is requested, to keep the main bundle small. */
async function loadPdf() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  return { jsPDF, autoTable }
}

export function exportClientsCsv(clients: ClientSummary[], branchCode: string) {
  downloadCsv(
    `clients-${branchCode}-${format(new Date(), 'yyyy-MM-dd')}.csv`,
    ['Name', 'Mobile', 'Alternate phone', 'Email', 'Gender', 'Completed visits', 'Total spent', 'Last visit', 'Client since', 'Notes'],
    clients.map((client) => [
      client.fullName,
      client.mobile,
      client.phone,
      client.email,
      client.gender,
      client.completedVisits,
      client.totalSpent,
      dateText(client.lastVisitAt),
      dateText(client.createdAt),
      client.notes,
    ]),
  )
}

export async function exportClientsPdf(clients: ClientSummary[], branchName: string, branchCode: string) {
  const { jsPDF, autoTable } = await loadPdf()
  const doc = new jsPDF({ orientation: 'landscape' })
  doc.setFontSize(15).text(branchName.replace('—', '-'), 14, 16)
  doc.setFontSize(9).text(`Client list | ${clients.length} clients | ${format(new Date(), 'd MMM yyyy')}`, 14, 22)
  autoTable(doc, {
    startY: 27,
    head: [['Name', 'Mobile', 'Email', 'Visits', 'Total spent', 'Last visit']],
    body: clients.map((client) => [
      client.fullName,
      client.mobile,
      client.email ?? '-',
      client.completedVisits,
      rupees(client.totalSpent),
      dateText(client.lastVisitAt) || '-',
    ]),
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [33, 26, 21] },
  })
  doc.save(`clients-${branchCode}-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
}

export function exportHistoryCsv(client: ClientSummary, history: Appointment[], branchCode: string) {
  downloadCsv(
    `history-${fileSafe(client.fullName) || client.id}-${branchCode}.csv`,
    ['Code', 'Date', 'Time', 'Services', 'Stylist', 'Amount', 'Discount', 'Payable', 'Status', 'Source', 'Notes'],
    history.map((visit) => [
      visit.code,
      format(parseISO(visit.startAt), 'yyyy-MM-dd'),
      format(parseISO(visit.startAt), 'HH:mm'),
      visit.items.map((item) => item.name).join(' | '),
      visit.employeeName,
      visit.totalAmount,
      visit.discount,
      visit.payable,
      statusMeta(visit.status).label,
      sourceLabel(visit.source),
      visit.notes,
    ]),
  )
}

export async function downloadInvoicePdf({ invoiceNumber, branch, client, visit }: Invoice) {
  const { jsPDF, autoTable } = await loadPdf()
  const doc = new jsPDF()
  const right = 196

  doc.setFont('helvetica', 'bold').setFontSize(16).text(branch.name.replace('—', '-'), 14, 18)
  doc.setFont('helvetica', 'normal').setFontSize(9)
  const address = doc.splitTextToSize(
    [branch.address, branch.city].filter(Boolean).join(', '),
    110,
  ) as string[]
  const contact = [branch.phone, branch.email].filter(Boolean).join(' | ')
  doc.text([...address, contact], 14, 24)

  doc.setFont('helvetica', 'bold').setFontSize(18).text('INVOICE', right, 18, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(9)
  doc.text([invoiceNumber, `Date: ${dateText(visit.startAt)}`], right, 25, { align: 'right' })

  doc.setDrawColor(191, 154, 94).line(14, 40, right, 40)
  doc.setFont('helvetica', 'bold').text('Billed to', 14, 47)
  doc.setFont('helvetica', 'normal')
  doc.text([client.fullName, client.mobile, client.email ?? ''].filter(Boolean), 14, 52)
  doc.text(`Stylist: ${visit.employeeName}`, right, 47, { align: 'right' })

  let finalY = 0
  autoTable(doc, {
    startY: 66,
    head: [['#', 'Service', 'Duration', 'Amount']],
    body: visit.items.map((item, index) => [
      index + 1,
      item.name,
      `${item.durationMinutes} min`,
      rupees(item.price),
    ]),
    styles: { fontSize: 9.5 },
    headStyles: { fillColor: [33, 26, 21] },
    columnStyles: { 0: { cellWidth: 12 }, 3: { halign: 'right' } },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 3) data.cell.styles.halign = 'right'
    },
    didDrawPage: (data) => {
      finalY = data.cursor?.y ?? finalY
    },
  })

  // Start a new page when the totals would not fit under a long service list.
  if (finalY > 250) {
    doc.addPage()
    finalY = 14
  }
  const totals: [string, string][] = [
    ['Subtotal', rupees(visit.totalAmount)],
    ['Discount', `- ${rupees(visit.discount)}`],
    ['Total', rupees(visit.payable)],
  ]
  totals.forEach(([label, value], index) => {
    const y = finalY + 10 + index * 7
    doc.setFont('helvetica', index === 2 ? 'bold' : 'normal').setFontSize(index === 2 ? 12 : 10)
    doc.text(label, 135, y)
    doc.text(value, right, y, { align: 'right' })
  })

  doc.setFont('helvetica', 'normal').setFontSize(9).text('Thank you for visiting.', 14, finalY + 42)
  doc.save(`${fileSafe(invoiceNumber)}.pdf`)
}