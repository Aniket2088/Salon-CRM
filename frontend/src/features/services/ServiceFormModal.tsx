import { useState, type FormEvent } from 'react'
import { AlertCircle } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import { CATEGORY_LABELS } from '../../lib/format'
import { Modal, ModalClose, Spinner } from '../../components/ui'
import type { ServiceCategory } from '../../types'
import type { ManagedService, ServiceForm } from './types'

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ServiceCategory[]

interface ServiceFormModalProps {
  /** Pass a service to edit it; omit to add a new one. */
  service?: ManagedService | null
  onClose: () => void
  onSaved: (saved: ManagedService, mode: 'created' | 'updated') => void
}

export function ServiceFormModal({ service, onClose, onSaved }: ServiceFormModalProps) {
  const { push } = useToast()
  const editing = Boolean(service)

  const [form, setForm] = useState<ServiceForm>({
    name: service?.name ?? '',
    category: service?.category ?? 'HAIR',
    durationMinutes: String(service?.durationMinutes ?? 60),
    price: service ? String(service.price) : '',
    description: service?.description ?? '',
    active: service?.active ?? true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = <K extends keyof ServiceForm>(key: K, value: ServiceForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: '' }))
  }

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'Service name is required.'
    const duration = Number(form.durationMinutes)
    if (!Number.isInteger(duration) || duration < 5 || duration > 600) {
      next.durationMinutes = 'Enter 5 to 600 minutes.'
    }
    const price = Number(form.price)
    if (form.price.trim() === '' || !Number.isFinite(price) || price < 0) {
      next.price = 'Enter a valid price.'
    }
    return next
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const problems = validate()
    setErrors(problems)
    setFormError(null)
    if (Object.keys(problems).length > 0) return

    setSaving(true)
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        category: form.category,
        durationMinutes: Number(form.durationMinutes),
        price: Number(form.price),
        description: form.description.trim() || null,
        active: form.active,
      })
      const saved = editing
        ? await api<ManagedService>(`/api/services/${service!.id}`, { method: 'PUT', body })
        : await api<ManagedService>('/api/services', { method: 'POST', body })
      push(editing ? 'Service updated.' : 'Service added.', 'success')
      onSaved(saved, editing ? 'updated' : 'created')
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) setErrors(error.fieldErrors)
        setFormError(error.message)
      } else {
        setFormError('Could not save this service. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={onClose} size="md" labelledBy="service-form-title">
      <form onSubmit={submit} noValidate className="services-form">
        <div className="modal__head">
          <div>
            <div className="modal__title" id="service-form-title">
              {editing ? 'Edit service' : 'Add service'}
            </div>
            <div className="modal__sub">
              {editing ? 'Changes apply to new bookings only.' : 'It becomes available for booking right away.'}
            </div>
          </div>
          <ModalClose onClose={onClose} />
        </div>

        <div className="modal__body">
          {formError ? (
            <div className="alert alert--error" style={{ marginBottom: 14 }}>
              <AlertCircle size={15} />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="form-grid">
            <div className="field span-2">
              <label className="field__label" htmlFor="svc-name">
                Service name
              </label>
              <input
                id="svc-name"
                className="input"
                value={form.name}
                maxLength={120}
                autoFocus
                placeholder="e.g. Haircut & Styling"
                onChange={(event) => set('name', event.target.value)}
              />
              {errors.name ? <span className="field__error">{errors.name}</span> : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="svc-category">
                Category
              </label>
              <select
                id="svc-category"
                className="select"
                value={form.category}
                onChange={(event) => set('category', event.target.value as ServiceCategory)}
              >
                {CATEGORIES.map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
              {errors.category ? <span className="field__error">{errors.category}</span> : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="svc-duration">
                Duration (minutes)
              </label>
              <input
                id="svc-duration"
                className="input"
                type="number"
                min={5}
                max={600}
                step={5}
                value={form.durationMinutes}
                onChange={(event) => set('durationMinutes', event.target.value)}
              />
              {errors.durationMinutes ? <span className="field__error">{errors.durationMinutes}</span> : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="svc-price">
                Price (₹)
              </label>
              <input
                id="svc-price"
                className="input"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                placeholder="0"
                value={form.price}
                onChange={(event) => set('price', event.target.value)}
              />
              {errors.price ? <span className="field__error">{errors.price}</span> : null}
            </div>

            <div className="field">
              <span className="field__label">Status</span>
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => set('active', event.target.checked)}
                />
                Active — available for booking
              </label>
            </div>

            <div className="field span-2">
              <label className="field__label" htmlFor="svc-desc">
                Description <span style={{ textTransform: 'none', fontWeight: 400 }}>(optional)</span>
              </label>
              <textarea
                id="svc-desc"
                className="textarea"
                rows={3}
                maxLength={255}
                placeholder="What the client gets from this service"
                value={form.description}
                onChange={(event) => set('description', event.target.value)}
              />
              {errors.description ? <span className="field__error">{errors.description}</span> : null}
            </div>
          </div>
        </div>

        <div className="modal__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? <Spinner /> : null}
            {editing ? 'Save changes' : 'Add service'}
          </button>
        </div>
      </form>
    </Modal>
  )
}