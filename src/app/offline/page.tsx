'use client'

import { WifiOff, RefreshCw } from 'lucide-react'
import { motion } from 'framer-motion'

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload()
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-background">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        className="w-20 h-20 bg-secondary/10 rounded-full flex items-center justify-center mb-6"
      >
        <WifiOff className="w-10 h-10 text-secondary" strokeWidth={1.5} />
      </motion.div>

      <motion.h1
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="text-h1 text-primary mb-2 text-center"
      >
        Geen verbinding
      </motion.h1>

      <motion.p
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="text-body text-secondary text-center mb-8 max-w-xs"
      >
        Je bent offline. Controleer je internetverbinding en probeer het opnieuw.
      </motion.p>

      <motion.button
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleRetry}
        className="flex items-center gap-2 px-6 py-3 bg-accent text-white rounded-standard font-medium shadow-elevated"
      >
        <RefreshCw className="w-5 h-5" />
        <span>Opnieuw proberen</span>
      </motion.button>

      <motion.p
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="text-caption text-secondary/60 mt-8 text-center"
      >
        Sommige functies zijn offline beschikbaar
      </motion.p>
    </div>
  )
}

