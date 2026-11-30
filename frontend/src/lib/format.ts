import { format, parseISO } from 'date-fns'
import type { AppointmentStatus, DayKey, ServiceCategory } from '../types'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function money(value: number | string | null | undefined): string {
  const numeric = typeof value === 'string' ? Number(value) : value ?? 0
  return currency.format(Number.isFinite(numeric) ? numeric : 0)
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export function parseDateTime(value: string): Date {
  return parseISO(value)
}

export function timeLabel(value: string | Date): string {
  const date = typeof value === 'string' ? parseISO(value) : value
  return format(date, 'h:mm a')
}

export function timeRange(start: string, end: string): string {
  return `${timeLabel(start)} – ${timeLabel(end)}`
}

export function formatDayTitle(date: Date): string {
  return format(date, 'EEEE, d MMMM yyyy')
}

export function formatShortDate(value: string | Date): string {
  const date = typeof value === 'string' ? parseISO(value) : value
  return format(date, 'EEE, d MMM yyyy')
}

export function formatDateInput(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function isoDateOnly(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function minutesFromTime(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + (minutes || 0)
}

export function dateAtMinutes(base: Date, minutes: number): Date {
  const next = new Date(base)
  next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return next
}

export const DAYS: { key: DayKey; short: string; full: string }[] = [
  { key: 'MONDAY', short: 'Mon', full: 'Monday' },
  { key: 'TUESDAY', short: 'Tue', full: 'Tuesday' },
  { key: 'WEDNESDAY', short: 'Wed', full: 'Wednesday' },
  { key: 'THURSDAY', short: 'Thu', full: 'Thursday' },
  { key: 'FRIDAY', short: 'Fri', full: 'Friday' },
  { key: 'SATURDAY', short: 'Sat', full: 'Saturday' },
  { key: 'SUNDAY', short: 'Sun', full: 'Sunday' },
]

export const DAY_KEYS: DayKey[] = DAYS.map((day) => day.key)

export function dayKeyOf(date: Date): DayKey {
  const index = (date.getDay() + 6) % 7
  return DAY_KEYS[index]
}

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  HAIR: 'Hair',
  SKIN: 'Skin',
  NAILS: 'Nails',
  MAKEUP: 'Makeup',
  SPA: 'Spa',
  BRIDAL: 'Bridal',
  GROOMING: 'Grooming',
  OTHER: 'Other',
}

export function categoryLabel(category: ServiceCategory): string {
  return CATEGORY_LABELS[category] ?? 'Other'
}

export const STATUS_META: Record<
  AppointmentStatus,
  { label: string; badge: string; color: string }
> = {
  BOOKED: { label: 'Booked', badge: 'badge--booked', color: '#8a7c6d' },
  CONFIRMED: { label: 'Confirmed', badge: 'badge--confirmed', color: '#3d6a8c' },
  IN_PROGRESS: { label: 'In service', badge: 'badge--progress', color: '#a9742c' },
  COMPLETED: { label: 'Completed', badge: 'badge--completed', color: '#3f7a5e' },
  CANCELLED: { label: 'Cancelled', badge: 'badge--cancelled', color: '#b4483c' },
  NO_SHOW: { label: 'No show', badge: 'badge--muted', color: '#8a7c6d' },
}

export function statusMeta(status: AppointmentStatus) {
  return STATUS_META[status] ?? STATUS_META.BOOKED
}

export const SOURCE_LABELS: Record<string, string> = {
  WALK_IN: 'Walk-in',
  PHONE: 'Phone',
  ONLINE: 'Online',
  REFERRAL: 'Referral',
  REPEAT: 'Repeat client',
}

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source
}

export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${count === 1 ? singular : pluralForm ?? `${singular}s`}`
}

export function relativeDay(date: Date): string {
  const today = new Date()
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diff = Math.round((startOfDate.getTime() - startOfToday.getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return format(date, 'EEEE')
}
