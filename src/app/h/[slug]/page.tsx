import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import GuestPortal from './GuestPortal'

export default async function HotelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: hotel } = await supabase.from('hotels').select('*').eq('slug', slug).single()
  if (!hotel) notFound()

  const { data: rooms } = await supabase
    .from('rooms')
    .select('*')
    .eq('hotel_id', hotel.id)
    .eq('status', 'available')
    .order('room_number')

  return <GuestPortal hotel={hotel} rooms={rooms ?? []} />
}
