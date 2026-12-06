'use client'

// force-dynamic prevents Next.js from statically prerendering this page,
// which avoids the React useContext=null crash during Turbopack static generation
export const dynamic = 'force-dynamic'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const missingSupabaseConfig = error.message.includes('Set NEXT_PUBLIC_SUPABASE_URL')

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#09090b',
          color: '#f4f4f5',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>🏨</div>
          <h2 style={{ color: '#10b981', marginBottom: '0.5rem' }}>
            {missingSupabaseConfig ? 'Supabase is not configured' : 'Something went wrong'}
          </h2>
          <p style={{ maxWidth: '28rem', lineHeight: 1.6, margin: '0 auto 1.5rem', color: '#a1a1aa' }}>
            {missingSupabaseConfig
              ? 'Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) to this Vercel project, then redeploy.'
              : 'Please try again. If the problem continues, contact the hotel administrator.'}
          </p>
          <button
            onClick={reset}
            style={{
              background: 'linear-gradient(115deg,#10b981,#f59e0b)',
              color: '#fff',
              border: 'none',
              padding: '0.6rem 1.4rem',
              borderRadius: '0.5rem',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            {missingSupabaseConfig ? 'Retry after redeploy' : 'Try again'}
          </button>
        </div>
      </body>
    </html>
  )
}
