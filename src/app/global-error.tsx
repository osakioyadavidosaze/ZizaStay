'use client'

// force-dynamic prevents Next.js from statically prerendering this page,
// which avoids the React useContext=null crash during Turbopack static generation
export const dynamic = 'force-dynamic'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0d0d0f',
          color: '#f0ede8',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>🏨</div>
          <h2 style={{ color: '#b8860b', marginBottom: '0.5rem' }}>Something went wrong</h2>
          <button
            onClick={reset}
            style={{
              background: 'linear-gradient(135deg,#b8860b,#d4a017)',
              color: '#fff',
              border: 'none',
              padding: '0.6rem 1.4rem',
              borderRadius: '0.5rem',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
