'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Package, ShoppingCart, BarChart3, Settings, type LucideIcon } from 'lucide-react'
import { useHaptics } from '@/hooks/use-haptics'

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

const navItems: NavItem[] = [
  { href: '/', label: 'Inventory', icon: Package },
  { href: '/order', label: 'Order', icon: ShoppingCart },
  { href: '/insights', label: 'Insights', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
]

// Routes where bottom nav should be hidden
const HIDDEN_ROUTES = [
  '/auth/login',
  '/auth/signup',
  '/setup-api',
  '/onboarding',
  '/home', // Launchpad - full screen experience
]

export function BottomNav() {
  const pathname = usePathname()
  const { lightTap } = useHaptics()

  // Hide nav on auth and setup pages
  const shouldHide = HIDDEN_ROUTES.some(route => pathname?.startsWith(route))
  
  if (shouldHide) {
    return null
  }

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-border"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Gradient overlay for glass effect */}
      <div className="absolute inset-0 bg-gradient-to-t from-surface/50 to-transparent pointer-events-none" />
      
      <div className="relative flex items-center justify-around h-16 max-w-md mx-auto px-4">
        {navItems.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/' && pathname?.startsWith(item.href)) ||
            (item.href === '/' && pathname === '/demo')
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => lightTap()}
              className="relative flex flex-col items-center justify-center w-16 h-full no-select"
            >
              <motion.div
                className="flex flex-col items-center gap-1"
                whileTap={{ scale: 0.85 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              >
                <div className="relative">
                  <Icon
                    className={`w-6 h-6 transition-colors duration-200 ${
                      isActive ? 'text-accent' : 'text-secondary'
                    }`}
                    strokeWidth={isActive ? 2.2 : 1.5}
                  />
                  {isActive && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="absolute -inset-2.5 bg-accent/12 rounded-2xl -z-10"
                      transition={{
                        type: 'spring',
                        stiffness: 500,
                        damping: 35,
                      }}
                    />
                  )}
                </div>
                <span
                  className={`text-[11px] font-medium transition-colors duration-200 ${
                    isActive ? 'text-accent' : 'text-secondary'
                  }`}
                >
                  {item.label}
                </span>
              </motion.div>
            </Link>
          )
        })}
      </div>

      {/* iOS Home Indicator visual guide */}
      <div 
        className="flex justify-center pb-1"
        style={{
          display: 'env(safe-area-inset-bottom, 0px) > 0px ? flex : none',
        }}
      >
        <div className="w-32 h-1 bg-primary/10 rounded-full" />
      </div>
    </nav>
  )
}
