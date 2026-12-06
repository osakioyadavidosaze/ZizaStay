import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { createClient as createSessionClient } from '@/lib/supabase/server'

type StaffPayload = {
  hotel_id: string
  full_name: string
  username: string
  password: string
}

export async function POST(request: Request) {
  let payload: StaffPayload
  try {
    payload = await request.json() as StaffPayload
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const fullName = payload?.full_name?.trim()
  const username = payload?.username?.trim().toLowerCase()
  const password = payload?.password
  if (
    !payload?.hotel_id
    || !fullName
    || !username
    || !/^[a-z0-9._-]{3,30}$/.test(username)
    || typeof password !== 'string'
    || password.length < 8
  ) {
    return NextResponse.json({ error: 'Enter a name, a 3–30 character username, and a password of at least 8 characters' }, { status: 400 })
  }

  const sessionClient = await createSessionClient()
  const { data: { user }, error: authError } = await sessionClient.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in as the hotel owner to add staff' }, { status: 401 })
  }

  const { data: owner, error: ownerError } = await sessionClient
    .from('hotel_staff')
    .select('hotel_id')
    .eq('user_id', user.id)
    .eq('hotel_id', payload.hotel_id)
    .eq('role', 'owner')
    .maybeSingle()
  if (ownerError) {
    return NextResponse.json({ error: ownerError.message }, { status: 500 })
  }
  if (!owner) {
    return NextResponse.json({ error: 'Only this hotel’s owner can add receptionist accounts' }, { status: 403 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'Staff account creation is not configured on this server' }, { status: 503 })
  }

  const admin = createSupabaseAdminClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const email = `${username}@login.ziza.invalid`
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, full_name: fullName },
  })
  if (createError || !created.user) {
    return NextResponse.json({ error: createError?.message ?? 'Could not create receptionist account' }, { status: 400 })
  }

  const { error: staffError } = await admin.from('hotel_staff').insert({
    hotel_id: owner.hotel_id,
    user_id: created.user.id,
    role: 'receptionist',
    full_name: fullName,
  })
  if (staffError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(created.user.id)
    return NextResponse.json({
      error: cleanupError
        ? `${staffError.message}. The new auth account also needs manual cleanup: ${cleanupError.message}`
        : staffError.message,
    }, { status: 500 })
  }

  const { error: auditError } = await admin.from('audit_logs').insert({
    hotel_id: owner.hotel_id,
    user_id: user.id,
    staff_name: user.user_metadata.full_name ?? user.user_metadata.username ?? user.email,
    action: 'receptionist_account_created',
    details: { username, full_name: fullName },
  })
  if (auditError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(created.user.id)
    return NextResponse.json({
      error: cleanupError
        ? `${auditError.message}. The new auth account also needs manual cleanup: ${cleanupError.message}`
        : auditError.message,
    }, { status: 500 })
  }

  return NextResponse.json({ id: created.user.id, username }, { status: 201 })
}
