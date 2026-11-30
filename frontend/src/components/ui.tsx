import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CalendarOff, X } from 'lucide-react'
import type { AppointmentStatus } from '../types'
import { initials, statusMeta } from '../lib/format'

export function Logo({ compact = false, sub = 'Salon & Spa Cloud' }: { compact?: boolean; sub?: string }) {
  return (
    <div className={compact ? 'sidebar__brand' : 'auth-brand'}>
      <div className="brand-mark" aria-hidden="true">
        S
      </div>
      <div>
        <div className={compact ? 'sidebar__brand-name' : 'auth-brand__name'}>SalonSuite</div>
        <div className={compact ? 'sidebar__brand-sub' : 'auth-brand__sub'}>{sub}</div>
      </div>
    </div>
  )
}

export function Avatar({
  name,
  color,
  size = 34,
  square = false,
  ring = false,
}: {
  name: string
  color?: string | null
  size?: number
  square?: boolean
  ring?: boolean
}) {
  return (
    <span
      className={`avatar${square ? ' avatar--square' : ''}${ring ? ' avatar--ring' : ''}`}
      style={{ ['--size' as string]: `${size}px`, background: color || '#8a7c6d' }}
      aria-hidden="true"
    >
      {initials(name || '?')}
    </span>
  )
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = statusMeta(status)
  return (
    <span className={`badge ${meta.badge}`}>
      {meta.label}
    </span>
  )
}

export function Spinner({ dark = false }: { dark?: boolean }) {
  return <span className={`spinner${dark ? ' spinner--dark' : ''}`} aria-label="Loading" />
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode
  title: string
  text?: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      {icon ? <div className="empty-state__icon">{icon}</div> : null}
      <div className="empty-state__title">{title}</div>
      {text ? <p className="empty-state__text">{text}</p> : null}
      {action ? <div style={{ marginTop: 10 }}>{action}</div> : null}
    </div>
  )
}

export function CalClosedIcon() {
  return <CalendarOff size={15} />
}

interface ModalProps {
  onClose: () => void
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
  labelledBy?: string
}

export function Modal({ onClose, children, size = 'lg', labelledBy }: ModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return createPortal(
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`modal${size === 'md' ? ' modal--md' : size === 'sm' ? ' modal--sm' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function ModalClose({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
      <X size={18} />
    </button>
  )
}

export function Drawer({
  onClose,
  children,
  labelledBy,
}: {
  onClose: () => void
  children: ReactNode
  labelledBy?: string
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return createPortal(
    <>
      <div className="drawer-backdrop" onClick={onClose} role="presentation" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </aside>
    </>,
    document.body,
  )
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  title: string
  message?: string
  confirmLabel?: string
  tone?: 'danger' | 'primary'
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}) {
  return (
    <Modal onClose={onCancel} size="sm">
      <div className="modal__head">
        <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
          <span
            className="stat__icon"
            style={tone === 'danger' ? { background: '#fdf1ef', color: '#b4483c', borderColor: '#f3d9d4' } : undefined}
          >
            <AlertTriangle size={17} />
          </span>
          <div>
            <div className="modal__title" style={{ fontSize: 20 }}>
              {title}
            </div>
            {message ? <div className="modal__sub">{message}</div> : null}
          </div>
        </div>
        <ModalClose onClose={onCancel} />
      </div>
      {children ? <div className="modal__body">{children}</div> : null}
      <div className="modal__foot">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
          Keep it
        </button>
        <button
          type="button"
          className={`btn ${tone === 'danger' ? 'btn--danger' : 'btn--primary'}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? <Spinner /> : null}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
