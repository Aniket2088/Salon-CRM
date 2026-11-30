import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { AlertCircle, CalendarDays, Download, FileText } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import { durationLabel, formatShortDate, money, timeRange } from '../../lib/format'
import { Avatar, Drawer, EmptyState, ModalClose, Spinner, StatusBadge } from '../../components/ui'
import { downloadInvoicePdf, exportHistoryCsv } from './exports'
import type { ClientDetail, ClientSummary, Invoice } from './types'

export function ClientDrawer({
  client,
  branchId,
  branchCode,
  onClose,
}: {
  client: ClientSummary
  branchId: number
  branchCode: string
  onClose: () => void
}) {
  const { push } = useToast()
  const [detail, setDetail] = useState<ClientDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setDetail(null)
    setError(null)
    api<ClientDetail>(`/api/clients/${client.id}?branchId=${branchId}`)
      .then((data) => {
        if (!cancelled) setDetail(data)
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(reason instanceof ApiError ? reason.message : 'Could not load the service history.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [client.id, branchId])

  const downloadInvoice = async (appointmentId: number) => {
    setDownloading(appointmentId)
    try {
      const invoice = await api<Invoice>(
        `/api/clients/${client.id}/invoices/${appointmentId}?branchId=${branchId}`,
      )
      await downloadInvoicePdf(invoice)
      push('Invoice downloaded.', 'success')
    } catch (reason) {
      push(reason instanceof ApiError ? reason.message : 'Could not create the invoice PDF.', 'error')
    } finally {
      setDownloading(null)
    }
  }

  const info = detail?.client ?? client

  return (
    <Drawer onClose={onClose} labelledBy="client-drawer-title">
      <div className="drawer__head">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div className="row" style={{ gap: 12, minWidth: 0 }}>
            <Avatar name={info.fullName} size={42} />
            <div style={{ minWidth: 0 }}>
              <div id="client-drawer-title" className="modal__title" style={{ fontSize: 20 }}>
                {info.fullName}
              </div>
              <div className="modal__sub">{info.mobile}</div>
            </div>
          </div>
          <ModalClose onClose={onClose} />
        </div>
      </div>

      <div className="drawer__body">
        <div className="kv">
          <div className="kv__item">
            <span className="kv__label">Email</span>
            <span className="kv__value" style={{ overflowWrap: 'anywhere' }}>{info.email || '—'}</span>
          </div>
          <div className="kv__item">
            <span className="kv__label">Gender</span>
            <span className="kv__value">{info.gender || '—'}</span>
          </div>
          <div className="kv__item">
            <span className="kv__label">Completed visits here</span>
            <span className="kv__value">{info.completedVisits}</span>
          </div>
          <div className="kv__item">
            <span className="kv__label">Total spent here</span>
            <span className="kv__value">{money(info.totalSpent)}</span>
          </div>
          <div className="kv__item">
            <span className="kv__label">Last visit</span>
            <span className="kv__value">{info.lastVisitAt ? formatShortDate(info.lastVisitAt) : '—'}</span>
          </div>
          <div className="kv__item">
            <span className="kv__label">Client since</span>
            <span className="kv__value">{format(parseISO(info.createdAt), 'd MMM yyyy')}</span>
          </div>
        </div>

        {info.notes ? <div className="note-box">{info.notes}</div> : null}

        <div>
          <div className="drawer__section-title">Service history · this branch</div>
          {error ? (
            <div className="alert alert--error">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          ) : !detail ? (
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="skel" style={{ height: 96 }} />
              <div className="skel" style={{ height: 96 }} />
            </div>
          ) : detail.history.length === 0 ? (
            <EmptyState
              icon={<CalendarDays size={18} />}
              title="No visits yet"
              text="Bookings made at this branch will appear here."
            />
          ) : (
            <div className="client-history">
              {detail.history.map((visit) => (
                <article className="client-visit" key={visit.id}>
                  <div className="client-visit__top">
                    <div>
                      <b>{formatShortDate(visit.startAt)}</b>
                      <div className="client-visit__meta">
                        {timeRange(visit.startAt, visit.endAt)} · {visit.employeeName}
                      </div>
                    </div>
                    <StatusBadge status={visit.status} />
                  </div>
                  <ul className="client-visit__items">
                    {visit.items.map((item) => (
                      <li key={item.id}>
                        <span>
                          {item.name} <small>{durationLabel(item.durationMinutes)}</small>
                        </span>
                        <span>{money(item.price)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="client-visit__foot">
                    <span>
                      <b>{money(visit.payable)}</b>
                      {Number(visit.discount) > 0 ? (
                        <small> after {money(visit.discount)} discount</small>
                      ) : null}
                    </span>
                    {visit.status === 'COMPLETED' ? (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => void downloadInvoice(visit.id)}
                        disabled={downloading !== null}
                      >
                        {downloading === visit.id ? <Spinner dark /> : <FileText size={14} />}
                        Invoice PDF
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="drawer__foot">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!detail || detail.history.length === 0}
          onClick={() => {
            if (!detail) return
            exportHistoryCsv(detail.client, detail.history, branchCode)
            push('Service history exported for Excel.', 'success')
          }}
        >
          <Download size={15} />
          Export history (CSV)
        </button>
      </div>
    </Drawer>
  )
}