export type DayKey =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY'

export type Role = 'OWNER' | 'ADMIN' | 'MANAGER' | 'RECEPTIONIST' | 'BEAUTICIAN'

export interface UserSummary {
  id: number
  name: string
  email: string
  role: Role
  branchId: number | null
  branchName: string
  avatarColor: string | null
  initials: string
}

export interface Branch {
  id: number
  name: string
  code: string
  address: string
  city: string
  phone: string
  email: string
  openingTime: string
  closingTime: string
  slotMinutes: number
  weeklyOffDays: DayKey[]
  staffCount: number
}

export interface Employee {
  id: number
  name: string
  code: string
  designation: string
  phone: string | null
  email: string | null
  color: string
  commissionPercent: number
  active: boolean
  branchId: number
  branchName: string
  weeklyOffDays: DayKey[]
  serviceIds: number[]
}

export type ServiceCategory =
  | 'HAIR'
  | 'SKIN'
  | 'NAILS'
  | 'MAKEUP'
  | 'SPA'
  | 'BRIDAL'
  | 'GROOMING'
  | 'OTHER'

export interface Service {
  id: number
  name: string
  category: ServiceCategory
  durationMinutes: number
  price: number
  description: string | null
}

export interface Customer {
  id: number
  firstName: string
  lastName: string | null
  fullName: string
  mobile: string
  phone: string | null
  email: string | null
  gender: string | null
  notes: string | null
  totalVisits: number
  branchId: number | null
}

export type AppointmentStatus =
  | 'BOOKED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'

export type AppointmentSource = 'WALK_IN' | 'PHONE' | 'ONLINE' | 'REFERRAL' | 'REPEAT'

export interface AppointmentItem {
  id: number
  serviceId: number | null
  name: string
  category: ServiceCategory
  price: number
  durationMinutes: number
}

export interface Appointment {
  id: number
  code: string
  branchId: number
  branchName: string
  employeeId: number
  employeeName: string
  employeeColor: string
  customerId: number | null
  customerName: string
  customerMobile: string | null
  customerEmail: string | null
  customerVisits: number
  startAt: string
  endAt: string
  durationMinutes: number
  status: AppointmentStatus
  source: AppointmentSource
  notes: string | null
  totalAmount: number
  discount: number
  payable: number
  items: AppointmentItem[]
  createdBy: string
  cancelReason: string | null
  createdAt: string
  updatedAt: string | null
}

export interface DaySummary {
  date: string
  total: number
  booked: number
  completed: number
  cancelled: number
  upcoming: number
  scheduledValue: number
  completedValue: number
}

export interface Holiday {
  id: number
  date: string
  name: string
  description: string | null
}

export interface EmployeeSchedule {
  id: number
  name: string
  designation: string
  color: string
  weeklyOffDays: DayKey[]
}

export interface ScheduleResponse {
  branchId: number
  branchName: string
  weeklyOffDays: DayKey[]
  holidays: Holiday[]
  employees: EmployeeSchedule[]
}

export interface AuthResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: UserSummary
}
