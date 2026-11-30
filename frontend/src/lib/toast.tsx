import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

type ToastTone = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

interface ToastContextValue {
  push: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = ++counter.current
    setItems((current) => [...current.slice(-2), { id, message, tone }])
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id))
    }, 4600)
  }, [])

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((item) => {
          const Icon = ICONS[item.tone]
          return (
            <div key={item.id} className={`toast toast--${item.tone}`}>
              <Icon size={16} />
              <span className="grow">{item.message}</span>
              <button
                type="button"
                aria-label="Dismiss"
                className="btn btn--icon btn--sm"
                style={{ color: 'inherit', background: 'transparent', height: 20, width: 20 }}
                onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
              >
                <X size={13} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}

/** Small helper so components can fire a toast on mount once. */
export function useMountToast(message: string | null) {
  const { push } = useToast()
  useEffect(() => {
    if (message) push(message, 'info')
  }, [message, push])
}
