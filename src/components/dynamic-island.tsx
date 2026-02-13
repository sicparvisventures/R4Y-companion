'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore, type IslandState } from '@/store/island-store'
import { useNetworkStatus } from '@/hooks/use-network-status'
import { Check, AlertCircle, Loader2, WifiOff } from 'lucide-react'

// Routes where Dynamic Island should be hidden
const HIDDEN_ROUTES = [
  '/home', // Launchpad - full screen experience
]

const islandVariants = {
  collapsed: {
    width: 126,
    height: 36,
    borderRadius: 18,
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 30,
    },
  },
  expanded: {
    width: 280,
    height: 48,
    borderRadius: 24,
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 30,
    },
  },
  offline: {
    width: 200,
    height: 44,
    borderRadius: 22,
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 30,
    },
  },
}

const contentVariants = {
  hidden: {
    opacity: 0,
    scale: 0.8,
    y: 10,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      delay: 0.1,
      duration: 0.2,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.8,
    y: -10,
    transition: {
      duration: 0.15,
    },
  },
}

function StateIcon({ state }: { state: IslandState }) {
  switch (state) {
    case 'loading':
      return (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        >
          <Loader2 className="w-5 h-5 text-white" strokeWidth={2.5} />
        </motion.div>
      )
    case 'success':
      return (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20 }}
        >
          <Check className="w-5 h-5 text-green-400" strokeWidth={2.5} />
        </motion.div>
      )
    case 'error':
      return (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20 }}
        >
          <AlertCircle className="w-5 h-5 text-red-400" strokeWidth={2.5} />
        </motion.div>
      )
    case 'offline':
      return (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20 }}
        >
          <WifiOff className="w-5 h-5 text-amber-400" strokeWidth={2.5} />
        </motion.div>
      )
    default:
      return null
  }
}

export function DynamicIsland() {
  const pathname = usePathname()
  const { isExpanded, content, showOffline, hideOffline, isOffline } = useIslandStore()
  const { isOnline } = useNetworkStatus()

  // Hide on certain routes
  const shouldHide = HIDDEN_ROUTES.some(route => pathname?.startsWith(route))

  // Handle network status changes
  useEffect(() => {
    if (!isOnline) {
      showOffline()
    } else if (isOffline) {
      hideOffline()
    }
  }, [isOnline, isOffline, showOffline, hideOffline])

  if (shouldHide) {
    return null
  }

  // Determine the animation variant
  const getVariant = () => {
    if (content.state === 'offline') return 'offline'
    if (isExpanded) return 'expanded'
    return 'collapsed'
  }

  return (
    <div 
      className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none"
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 0px), 12px)',
      }}
    >
      <motion.div
        className="bg-black flex items-center justify-center overflow-hidden pointer-events-auto"
        variants={islandVariants}
        initial="collapsed"
        animate={getVariant()}
        style={{
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.25)',
        }}
      >
        <AnimatePresence mode="wait">
          {(isExpanded || content.state === 'offline') && content.state !== 'idle' && (
            <motion.div
              key={content.state + content.message}
              className="flex items-center gap-3 px-4"
              variants={contentVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              <StateIcon state={content.state} />
              <span className={`text-sm font-medium tracking-tight ${
                content.state === 'offline' ? 'text-amber-400' : 'text-white'
              }`}>
                {content.message}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle pulse animation when loading */}
        {content.state === 'loading' && (
          <motion.div
            className="absolute inset-0 bg-white/5 rounded-full"
            animate={{
              opacity: [0, 0.3, 0],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        )}

        {/* Offline breathing animation */}
        {content.state === 'offline' && (
          <motion.div
            className="absolute inset-0 bg-amber-500/10 rounded-full"
            animate={{
              opacity: [0.1, 0.3, 0.1],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        )}
      </motion.div>
    </div>
  )
}
