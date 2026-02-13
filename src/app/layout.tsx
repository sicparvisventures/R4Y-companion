import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { DynamicIsland } from '@/components/dynamic-island'
import { BottomNav } from '@/components/bottom-nav'

const inter = Inter({ 
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'LPQ Inventory',
  description: 'Smart inventory management for LPQ',
  manifest: '/manifest.json',
  // Modern PWA meta tags (replaces deprecated apple-mobile-web-app-capable)
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'LPQ Inventory',
  },
  // Also add mobile-web-app-capable for modern browsers
  other: {
    'mobile-web-app-capable': 'yes',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#F7F7F9',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="nl" className={inter.variable}>
      <body className="font-sans antialiased bg-background">
        <DynamicIsland />
        
        <main className="min-h-dvh pt-14 pb-20">
          {children}
        </main>
        
        <BottomNav />
      </body>
    </html>
  )
}
