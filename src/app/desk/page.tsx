'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase/client'
import type { Reservation, Room, Hotel } from '@/lib/types'
import { statusColor, formatNaira } from '@/lib/utils'
import { toast, Toaster } from 'sonner'
import ThemeToggle from '@/components/ThemeToggle'
import AddRoomModal from './AddRoomModal'
import WalkInModal from './WalkInModal'
import { LogOut, Plus, UserPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'

type RoomFilter = 'all' | 'available' | 'occupied' | 'reserved' | 'cleaning' | 'maintenance'

export default function DeskPage() {
  const router = useRouter()
  const [hotel, setHotel] = useState<Hotel | null>(null)
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [filter, setFilter] = useState<RoomFilter>('all')
  const [showAddRoom, setShowAddRoom] = useState(false)
  const [showWalkIn, setShowWalkIn] = useState(false)
  const [staffName, setStaffName] = useState('')
  const [assignMap, setAssignMap] = useState<Record<string, string>>({})
  const [paymentMap, setPaymentMap] = useState<Record<string, Reservation['payment_method']>>({})
  const [rateMap, setRateMap] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError) { toast.error(authError.message); return }
    if (!user) { router.push('/login'); return }

    const { data: staff, error: staffError } = await supabase.from('hotel_staff').select('*, hotels(*)').eq('user_id', user.id).single()
    if (staffError) { toast.error(staffError.message); return }
    if (!staff) { toast.error('No hotel found for this account'); return }

    setStaffName(staff.full_name ?? 'Staff')
    const h = staff.hotels as unknown as Hotel
    setHotel(h)

    const [reservationsResult, roomsResult] = await Promise.all([
      supabase.from('reservations').select('*, rooms(*)').eq('hotel_id', h.id).eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('rooms').select('*').eq('hotel_id', h.id).order('room_number'),
    ])
    if (reservationsResult.error) { toast.error(reservationsResult.error.message); return }
    if (roomsResult.error) { toast.error(roomsResult.error.message); return }
    setReservations(reservationsResult.data ?? [])
    setRooms(roomsResult.data ?? [])
  }, [router])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!hotel?.id) return
    const interval = window.setInterval(() => { void load() }, 15000)
    return () => window.clearInterval(interval)
  }, [hotel?.id, load])

  async function approveReservation(res: Reservation) {
    const roomId = assignMap[res.id]
    if (!roomId) { toast.error('Select a room first'); return }
    const room = rooms.find(r => r.id === roomId)
    if (!room) return

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) { toast.error(userError?.message ?? 'Sign in again to continue'); return }
    const { data: updatedRoom, error: roomError } = await supabase
      .from('rooms').update({ status: 'occupied' }).eq('id', roomId).eq('status', 'available').select('id').maybeSingle()
    if (roomError || !updatedRoom) {
      toast.error(roomError?.message ?? 'That room is no longer available')
      await load()
      return
    }

    const { data: updatedReservation, error: reservationError } = await supabase
      .from('reservations')
      .update({
        status: 'checked_in',
        room_id: roomId,
        payment_method: paymentMap[res.id] ?? res.payment_method,
        payment_status: 'paid',
        approved_by: user.id,
      })
      .eq('id', res.id).eq('status', 'pending').select('id').maybeSingle()
    if (reservationError || !updatedReservation) {
      const { error: rollbackError } = await supabase.from('rooms').update({ status: 'available' }).eq('id', roomId)
      toast.error(rollbackError?.message ?? reservationError?.message ?? 'Reservation is no longer pending')
      await load()
      return
    }
    const { error: auditError } = await supabase.from('audit_logs').insert({
      hotel_id: hotel!.id,
      staff_name: staffName,
      action: 'check_in',
      details: { ref_code: res.ref_code, room: room.room_number, guest: res.guest_name },
    })
    if (auditError) toast.error(`Checked in, but audit log could not be saved: ${auditError.message}`)
    else toast.success(`${res.guest_name} checked in to Room ${room.room_number}`)
    load()
  }

  async function denyReservation(res: Reservation) {
    const { data: denied, error } = await supabase.from('reservations')
      .update({ status: 'denied' }).eq('id', res.id).eq('status', 'pending').select('id').maybeSingle()
    if (error || !denied) {
      toast.error(error?.message ?? 'Reservation is no longer pending')
      await load()
      return
    }
    const { error: auditError } = await supabase.from('audit_logs').insert({
      hotel_id: hotel!.id,
      staff_name: staffName,
      action: 'deny_reservation',
      details: { ref_code: res.ref_code },
    })
    if (auditError) toast.error(`Reservation denied, but audit log could not be saved: ${auditError.message}`)
    else toast.success('Reservation denied')
    load()
  }

  async function updateRoomStatus(room: Room, status: Room['status']) {
    const { data: updatedRoom, error: roomError } = await supabase
      .from('rooms').update({ status }).eq('id', room.id).eq('status', room.status).select('id').maybeSingle()
    if (roomError || !updatedRoom) {
      toast.error(roomError?.message ?? 'Room status changed elsewhere; refresh and try again')
      await load()
      return
    }
    if (room.status === 'occupied' && status === 'cleaning') {
      const { error: checkoutError } = await supabase.from('reservations')
        .update({ status: 'checked_out' }).eq('room_id', room.id).eq('status', 'checked_in')
      if (checkoutError) {
        const { error: rollbackError } = await supabase.from('rooms').update({ status: room.status }).eq('id', room.id)
        toast.error(rollbackError?.message ?? checkoutError.message)
        await load()
        return
      }
    }
    const { error: auditError } = await supabase.from('audit_logs').insert({
      hotel_id: hotel!.id,
      staff_name: staffName,
      action: `room_status_${status}`,
      details: { room: room.room_number },
    })
    if (auditError) toast.error(`Room updated, but audit log could not be saved: ${auditError.message}`)
    else toast.success(`Room ${room.room_number} marked ${status}`)
    load()
  }

  async function updateRoomRate(room: Room) {
    const rate = Number(rateMap[room.id] ?? room.nightly_rate)
    if (!Number.isFinite(rate) || rate < 0) {
      toast.error('Enter a valid non-negative nightly rate')
      return
    }
    const { data: updatedRoom, error } = await supabase.from('rooms')
      .update({ nightly_rate: rate })
      .eq('id', room.id)
      .eq('hotel_id', room.hotel_id)
      .select('id')
      .maybeSingle()
    if (error || !updatedRoom) {
      toast.error(error?.message ?? 'Could not update this room rate')
      return
    }
    const { error: auditError } = await supabase.from('audit_logs').insert({
      hotel_id: room.hotel_id,
      staff_name: staffName,
      action: 'room_rate_edit',
      details: { room: room.room_number, previous_rate: room.nightly_rate, nightly_rate: rate },
    })
    if (auditError) toast.error(`Rate updated, but audit log could not be saved: ${auditError.message}`)
    else toast.success(`Room ${room.room_number} rate updated`)
    setRateMap(current => {
      const next = { ...current }
      delete next[room.id]
      return next
    })
    await load()
  }

  const filteredRooms = filter === 'all' ? rooms : rooms.filter(r => r.status === filter)
  const availableRooms = rooms.filter(r => r.status === 'available')

  if (!hotel) return <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>Loading…</div>

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <header className="card border-x-0 border-t-0 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="font-bold text-lg">{hotel.name}</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>Front-Desk Console · {staffName}</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button className="btn-secondary text-sm flex items-center gap-1" onClick={() => router.push('/dashboard')}><LogOut size={14} /> Dashboard</button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-8">
        {/* Reservation Queue */}
        <section>
          <h2 className="font-bold text-lg mb-3">📥 Incoming Reservations ({reservations.length})</h2>
          {reservations.length === 0 && <p className="text-sm" style={{ color: 'var(--muted)' }}>No pending reservations.</p>}
          <div className="space-y-3">
            {reservations.map(res => (
              <div key={res.id} className="card p-4">
                <div className="flex flex-wrap gap-4 justify-between items-start">
                  <div className="space-y-1">
                    <div className="font-bold">{res.guest_name} <span className="text-sm font-normal" style={{ color: 'var(--muted)' }}>· {res.ref_code}</span></div>
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>📞 {res.guest_phone} · {res.id_type}: {res.id_number}</div>
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>📅 {res.checkin_date} → {res.checkout_date}</div>
                    <div className="flex gap-2 mt-1">
                      <span className={`badge ${statusColor(res.payment_method)}`}>{res.payment_method}</span>
                      <span className={`badge ${statusColor(res.payment_status)}`}>{res.payment_status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <select className="input w-40 text-sm" value={assignMap[res.id] ?? ''} onChange={e => setAssignMap(m => ({ ...m, [res.id]: e.target.value }))}>
                      <option value="">Assign Room</option>
                      {availableRooms.map(r => <option key={r.id} value={r.id}>Room {r.room_number} ({r.category})</option>)}
                    </select>
                    <select
                      className="input w-36 text-sm"
                      aria-label={`Payment method for ${res.guest_name}`}
                      value={paymentMap[res.id] ?? res.payment_method}
                      disabled={res.payment_status === 'paid'}
                      onChange={e => setPaymentMap(m => ({ ...m, [res.id]: e.target.value as Reservation['payment_method'] }))}
                    >
                      {(res.payment_status === 'paid' ? [res.payment_method] : ['pos', 'transfer', 'cash'] as const).map(method => (
                        <option key={method} value={method}>{method === 'transfer' ? 'Bank Transfer' : method.toUpperCase()}</option>
                      ))}
                    </select>
                    <button className="btn-primary text-sm" onClick={() => approveReservation(res)}>✓ Approve & Check-In</button>
                    <button className="btn-secondary text-sm" onClick={() => denyReservation(res)}>✗ Deny</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Room Management Board */}
        <section>
          <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
            <h2 className="font-bold text-lg">🛏️ Room Management Board</h2>
            <div className="flex gap-2">
              <button className="btn-primary text-sm flex items-center gap-1" onClick={() => setShowAddRoom(true)}><Plus size={14} /> Add Room</button>
              <button className="btn-secondary text-sm flex items-center gap-1" onClick={() => setShowWalkIn(true)}><UserPlus size={14} /> Walk-In</button>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-2 flex-wrap mb-4">
            {(['all', 'available', 'occupied', 'reserved', 'cleaning', 'maintenance'] as RoomFilter[]).map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors capitalize ${filter === f ? 'border-amber-600 text-amber-600' : 'border-transparent'}`}
                style={{ background: filter === f ? 'rgba(16,185,129,0.1)' : 'var(--card)' }}>
                {f} {f === 'all' ? `(${rooms.length})` : `(${rooms.filter(r => r.status === f).length})`}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map(room => (
              <div key={room.id} className="card p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <span className="font-bold">Room {room.room_number}</span>
                    <span className="ml-2 text-xs" style={{ color: 'var(--muted)' }}>{room.category}</span>
                  </div>
                  <span className={`badge ${statusColor(room.status)}`}>{room.status}</span>
                </div>
                <div className="text-sm mb-3" style={{ color: '#10b981' }}>{formatNaira(room.nightly_rate)}/night</div>
                <div className="flex gap-2 mb-3">
                  <input
                    className="input text-sm"
                    type="number"
                    min="0"
                    step="0.01"
                    aria-label={`Nightly rate for room ${room.room_number}`}
                    value={rateMap[room.id] ?? String(room.nightly_rate)}
                    onChange={event => setRateMap(current => ({ ...current, [room.id]: event.target.value }))}
                  />
                  <button className="btn-secondary text-xs py-1 px-2 whitespace-nowrap" onClick={() => updateRoomRate(room)}>
                    Save Rate
                  </button>
                </div>
                <div className="flex gap-1 flex-wrap">
                  {room.status === 'occupied' && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'cleaning')}>Check Out</button>
                  )}
                  {(room.status === 'cleaning' || room.status === 'maintenance' || room.status === 'reserved') && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'available')}>Mark Available</button>
                  )}
                  {room.status === 'available' && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'cleaning')}>Set Cleaning</button>
                  )}
                  {room.status !== 'maintenance' && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'maintenance')}>Maintenance</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {showAddRoom && <AddRoomModal hotelId={hotel.id} staffName={staffName} onClose={() => { setShowAddRoom(false); load() }} />}
      {showWalkIn && <WalkInModal hotel={hotel} rooms={availableRooms} staffName={staffName} onClose={() => { setShowWalkIn(false); load() }} />}
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </div>
  )
}
