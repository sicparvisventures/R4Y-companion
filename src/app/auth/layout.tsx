'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  
  // Hide the bottom nav and dynamic island on auth pages
  useEffect(() => {
    const bottomNav = document.querySelector('nav') as HTMLElement | null
    const dynamicIsland = document.querySelector('[data-dynamic-island]') as HTMLElement | null
    const main = document.querySelector('main') as HTMLElement | null
    
    if (bottomNav) bottomNav.style.display = 'none'
    if (dynamicIsland) dynamicIsland.style.display = 'none'
    if (main) {
      main.style.paddingTop = '0'
      main.style.paddingBottom = '0'
    }
    
    return () => {
      if (bottomNav) bottomNav.style.display = ''
      if (dynamicIsland) dynamicIsland.style.display = ''
      if (main) {
        main.style.paddingTop = ''
        main.style.paddingBottom = ''
      }
    }
  }, [pathname])

  return (
    <div className="fixed inset-0 bg-background z-50">
      {children}
    </div>
  )
}
