import type { Appointment } from '../../types'

export interface ClientSummary {
  id: number
  fullName: string
  mobile: string
  phone?: string | null
  email?: string | null
  gender?: string | null
  notes?: string | null
  createdAt: string
  completedVisits: number
  totalSpent: number
  lastVisitAt?: string | null
}

export interface ClientDetail {
  client: ClientSummary
  history: Appointment[]
}

export interface Invoice {
  invoiceNumber: string
  branch: {
    name: string
    address?: string | null
    city?: string | null
    phone?: string | null
    email?: string | null
  }
  client: ClientSummary
  visit: Appointment
}