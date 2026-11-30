import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, Wallet } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import { EmptyState } from '../../components/ui'

export interface TabProps {
  branchId: number
  branchName: string
  branchCode: string
  month: string
}

export const rupee = (value: number) =>
  `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const sum = <T,>(rows: T[], pick: (row: T) => number) =>
  rows.reduce((total, row) => total + Number(pick(row)), 0)

export const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'

/** Loads a payroll resource and ignores replies that arrive after the path has changed. */
export function useData<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path })
  const latest = useRef(path)
  latest.current = path

  const reload = useCallback(async () => {
    try {
      const data = await api<T>(path)
      if (latest.current === path) setState({ path, data })
    } catch (error) {
      if (latest.current === path) setState({ path, error: errorText(error) })
    }
  }, [path])

  useEffect(() => {
    setState({ path })
    void reload()
  }, [path, reload])

  const current = state.path === path ? state : { path }
  const setData = (data: T) => {
    if (latest.current === path) setState({ path, data })
  }
  return { data: current.data, error: current.error, reload, setData }
}

/** Runs one save or process action with a busy flag and toast messages. */
export function useAction() {
  const { push } = useToast()
  const [busy, setBusy] = useState(false)
  const run = async (task: () => Promise<void>, done?: string) => {
    setBusy(true)
    try {
      await task()
      if (done) push(done, 'success')
    } catch (error) {
      push(errorText(error), 'error')
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

export interface Column<T> {
  title: string
  cell: (row: T) => ReactNode
  /** Plain value for CSV export. Columns without it are screen only. */
  value?: (row: T) => string | number | null | undefined
  num?: boolean
}

export const text = <T,>(title: string, value: (row: T) => string | number, num = false): Column<T> =>
  ({ title, value, num, cell: value })

export const amount = <T,>(title: string, value: (row: T) => number): Column<T> =>
  ({ title, value, num: true, cell: (row) => rupee(value(row)) })

export function DataTable<T>({
  rows,
  error,
  columns,
  rowKey,
  empty,
}: {
  rows?: T[]
  error?: string
  columns: Column<T>[]
  rowKey: (row: T) => number
  empty: string
}) {
  if (error) {
    return (
      <div style={{ padding: 20 }}>
        <div className="alert alert--error">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      </div>
    )
  }
  if (!rows) {
    return (
      <div style={{ padding: 18 }}>
        <div className="skel" style={{ height: 220 }} />
      </div>
    )
  }
  if (rows.length === 0) return <EmptyState icon={<Wallet size={18} />} title={empty} />
  return (
    <div className="pay-scroll">
      <table className="pay-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.title} className={c.num ? 'num' : undefined}>{c.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => (
                <td key={c.title} className={c.num ? 'num' : undefined}>{c.cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function downloadCsv<T>(filename: string, columns: Column<T>[], rows: T[]) {
  const used = columns.filter((c) => c.value)
  const cell = (raw: string | number | null | undefined) => {
    let value = String(raw ?? '')
    // Stop spreadsheet apps from running typed-in text as a formula.
    if (typeof raw === 'string' && /^[=+\-@\t\r]/.test(value)) value = `'${value}`
    return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
  }
  const lines = [used.map((c) => cell(c.title)), ...rows.map((row) => used.map((c) => cell(c.value!(row))))]
  const blob = new Blob([`﻿${lines.map((l) => l.join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}