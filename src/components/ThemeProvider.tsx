'use client'
import dynamic from 'next/dynamic'

const ThemeProviderInner = dynamic(() => import('./ThemeProviderInner'), { ssr: false })

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <ThemeProviderInner>{children}</ThemeProviderInner>
}
