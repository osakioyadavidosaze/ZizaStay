import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

type BookingPayload = {
  reference: string
  hotel_id: string
  room_id: string
  guest_name: string
  guest_phone: string
  id_type: string
  id_number: string
  checkin_date: string
  checkout_date: string
}

type PaystackVerification = {
  status: boolean
  data?: {
    status?: string
    reference?: string
    amount?: number
    currency?: string
  }
}

const idTypes = new Set(['NIN', "Voter's Card", "Driver's License", 'Passport'])

export async function POST(request: Request) {
  let booking: BookingPayload
  try {
    booking = await request.json() as BookingPayload
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const required = [
    booking?.reference,
    booking?.hotel_id,
    booking?.room_id,
    booking?.guest_name,
    booking?.guest_phone,
    booking?.checkin_date,
    booking?.checkout_date,
  ]
  if (!required.every(value => typeof value === 'string' && value.trim())) {
    return NextResponse.json({ error: 'Complete all required booking details' }, { status: 400 })
  }
  if (!idTypes.has(booking.id_type)) {
    return NextResponse.json({ error: 'Choose a valid ID type' }, { status: 400 })
  }

  const checkin = new Date(`${booking.checkin_date}T00:00:00.000Z`)
  const checkout = new Date(`${booking.checkout_date}T00:00:00.000Z`)
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  if (
    Number.isNaN(checkin.getTime())
    || Number.isNaN(checkout.getTime())
    || checkin < today
    || checkout <= checkin
  ) {
    return NextResponse.json({ error: 'Choose valid future check-in and check-out dates' }, { status: 400 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY
  if (!supabaseUrl || !serviceRoleKey || !paystackSecretKey) {
    return NextResponse.json({ error: 'Online payments are not configured on this server' }, { status: 503 })
  }

  const nights = Math.ceil((checkout.getTime() - checkin.getTime()) / 86_400_000)
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: room, error: roomError } = await admin
    .from('rooms')
    .select('hotel_id, nightly_rate, status')
    .eq('id', booking.room_id)
    .eq('hotel_id', booking.hotel_id)
    .single()
  if (roomError || !room || room.status !== 'available') {
    return NextResponse.json({ error: 'That room is no longer available' }, { status: 409 })
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(booking.reference)}`,
    { headers: { Authorization: `Bearer ${paystackSecretKey}` }, cache: 'no-store' },
  )
  if (!response.ok) {
    return NextResponse.json({ error: 'Unable to verify payment with Paystack' }, { status: 502 })
  }
  const verification = await response.json() as PaystackVerification
  const expectedAmount = Math.round(Number(room.nightly_rate) * nights * 100)
  if (
    !verification.status
    || verification.data?.status !== 'success'
    || verification.data.reference !== booking.reference
    || verification.data.currency !== 'NGN'
    || verification.data.amount !== expectedAmount
  ) {
    return NextResponse.json({ error: 'Payment verification did not match this booking' }, { status: 402 })
  }

  const refCode = `RES-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
  const { error: insertError } = await admin.from('reservations').insert({
    hotel_id: booking.hotel_id,
    ref_code: refCode,
    guest_name: booking.guest_name.trim(),
    guest_phone: booking.guest_phone.trim(),
    id_type: booking.id_type,
    id_number: booking.id_number?.trim() || null,
    checkin_date: booking.checkin_date,
    checkout_date: booking.checkout_date,
    payment_method: 'online',
    payment_status: 'paid',
    status: 'pending',
    total_amount: Number(room.nightly_rate) * nights,
    paystack_ref: booking.reference,
  })
  if (insertError) {
    return NextResponse.json({ error: 'Payment was verified, but the reservation could not be saved. Contact the hotel with your Paystack reference.' }, { status: 500 })
  }

  return NextResponse.json({ ref_code: refCode })
}
