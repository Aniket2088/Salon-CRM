import type { ServiceCategory } from '../../types'

/** A service as returned by GET /api/services/manage (includes inactive ones). */
export interface ManagedService {
  id: number
  name: string
  category: ServiceCategory
  durationMinutes: number
  price: number
  description: string | null
  active: boolean
  bookingCount: number
  staffCount: number
}

export interface ServiceForm {
  name: string
  category: ServiceCategory
  durationMinutes: string
  price: string
  description: string
  active: boolean
}