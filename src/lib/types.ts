export type RoomStatus = 'available' | 'occupied' | 'reserved' | 'cleaning' | 'maintenance'
export type RoomCategory = 'Standard' | 'Deluxe' | 'Executive' | 'VIP Suite'
export type PaymentMethod = 'cash' | 'pos' | 'transfer' | 'online'
export type ReservationStatus = 'pending' | 'approved' | 'checked_in' | 'checked_out' | 'denied'
export type StaffRole = 'owner' | 'receptionist'

export interface Hotel {
  id: string
  slug: string
  name: string
  tagline?: string
  promo_headline?: string
  welcome_msg?: string
  checkin_rules?: string
  whatsapp?: string
  logo_url?: string
  banner_url?: string
  owner_id: string
  created_at: string
}

export interface Room {
  id: string
  hotel_id: string
  room_number: string
  category: RoomCategory
  nightly_rate: number
  short_rest_rate?: number
  amenities: string[]
  photo_url?: string
  status: RoomStatus
  created_at: string
}

export interface Reservation {
  id: string
  hotel_id: string
  room_id?: string
  ref_code: string
  guest_name: string
  guest_phone: string
  id_type?: string
  id_number?: string
  checkin_date: string
  checkout_date: string
  payment_method: PaymentMethod
  payment_status: 'pending' | 'paid'
  status: ReservationStatus
  total_amount?: number
  paystack_ref?: string
  approved_by?: string
  created_at: string
  rooms?: Room
}

export interface AuditLog {
  id: string
  hotel_id: string
  user_id?: string
  staff_name?: string
  action: string
  details?: Record<string, unknown>
  created_at: string
}

export interface HotelStaff {
  id: string
  hotel_id: string
  user_id: string
  role: StaffRole
  full_name?: string
  created_at: string
}
