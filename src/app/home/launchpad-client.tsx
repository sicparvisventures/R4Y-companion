'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { 
  Search,
  ExternalLink,
  Calendar,
  X,
  Boxes,
} from 'lucide-react'

// App configuration - Public landing page apps (only 2 main apps)
const APPS = [
  {
    id: 'reserve4you',
    name: 'Reserve4You',
    href: 'https://reserve4you.com',
    icon: Calendar,
    external: true,
    color: '#8B5CF6', // Purple
    description: 'Reservations',
  },
  {
    id: 'r4y-companion',
    name: 'R4Y Companion',
    href: '/auth/login',
    icon: Boxes,
    external: false,
    color: '#FF5A5F', // Coral - LPQ brand color
    description: 'Inventory & Orders',
  },
]

// App Icon Component with squircle mask and glassmorphism
function AppIcon({ 
  app, 
  index, 
  onClick 
}: { 
  app: typeof APPS[0]
  index: number
  onClick: () => void
}) {
  const Icon = app.icon

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.08 + 0.15 }}
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      className="flex flex-col items-center gap-3 group"
    >
      {/* Icon container with squircle shape */}
      <div 
        className="relative w-20 h-20 rounded-[22px] flex items-center justify-center shadow-lg overflow-hidden"
        style={{
          background: `linear-gradient(145deg, ${app.color}30, ${app.color}15)`,
          border: '1px solid rgba(255,255,255,0.3)',
          boxShadow: `0 8px 32px ${app.color}20, 0 2px 8px rgba(0,0,0,0.08)`,
        }}
      >
        {/* Glassmorphism shine effect */}
        <div 
          className="absolute inset-0 opacity-70"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.5) 0%, transparent 50%)',
          }}
        />
        
        {/* Icon */}
        <Icon 
          className="w-9 h-9 relative z-10" 
          style={{ color: app.color }}
          strokeWidth={1.5}
        />
        
        {/* External link indicator */}
        {app.external && (
          <div className="absolute top-2 right-2 w-5 h-5 bg-white/90 rounded-full flex items-center justify-center shadow-sm">
            <ExternalLink className="w-3 h-3 text-primary" />
          </div>
        )}
      </div>
      
      {/* Label */}
      <span 
        className="text-sm text-primary text-center font-medium leading-tight max-w-[90px]"
        style={{ textShadow: '0 1px 2px rgba(0,0,0,0.03)' }}
      >
        {app.name}
      </span>
    </motion.button>
  )
}

// Spotlight Search Component
function SpotlightSearch({ 
  isOpen, 
  onClose,
  onSelect,
}: { 
  isOpen: boolean
  onClose: () => void
  onSelect: (href: string, external?: boolean) => void
}) {
  const [query, setQuery] = useState('')

  const filteredApps = APPS.filter(app => 
    app.name.toLowerCase().includes(query.toLowerCase()) ||
    app.description?.toLowerCase().includes(query.toLowerCase())
  )

  const handleSelect = useCallback((app: typeof APPS[0]) => {
    onSelect(app.href, app.external)
    onClose()
    setQuery('')
  }, [onClose, onSelect])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-50"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed top-20 left-4 right-4 z-50 max-w-md mx-auto"
          >
            <div 
              className="bg-white/90 rounded-2xl shadow-2xl overflow-hidden"
              style={{
                backdropFilter: 'saturate(180%) blur(20px)',
                WebkitBackdropFilter: 'saturate(180%) blur(20px)',
              }}
            >
              {/* Search Input */}
              <div className="flex items-center gap-3 p-4 border-b border-border/50">
                <Search className="w-5 h-5 text-secondary" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search apps..."
                  className="flex-1 bg-transparent text-body text-primary placeholder:text-secondary focus:outline-none"
                  autoFocus
                />
                {query && (
                  <button onClick={() => setQuery('')} className="p-1">
                    <X className="w-4 h-4 text-secondary" />
                  </button>
                )}
              </div>

              {/* Results */}
              <div className="max-h-64 overflow-y-auto">
                {filteredApps.length > 0 ? (
                  filteredApps.map((app) => {
                    const Icon = app.icon
                    return (
                      <button
                        key={app.id}
                        onClick={() => handleSelect(app)}
                        className="w-full flex items-center gap-3 p-3 hover:bg-primary/5 transition-colors"
                      >
                        <div 
                          className="w-10 h-10 rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: `${app.color}15` }}
                        >
                          <Icon className="w-5 h-5" style={{ color: app.color }} />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-body font-medium text-primary">{app.name}</p>
                          <p className="text-caption text-secondary">{app.description}</p>
                        </div>
                        {app.external && (
                          <ExternalLink className="w-4 h-4 text-secondary" />
                        )}
                      </button>
                    )
                  })
                ) : (
                  <div className="p-4 text-center text-caption text-secondary">
                    No apps found
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export function LaunchpadClient() {
  const router = useRouter()
  const [showSearch, setShowSearch] = useState(false)

  const handleAppClick = useCallback((href: string, external?: boolean) => {
    if (external) {
      window.open(href, '_blank', 'noopener,noreferrer')
    } else {
      router.push(href)
    }
  }, [router])

  return (
    <div className="min-h-[100dvh] relative overflow-hidden">
      {/* Background with subtle gradient */}
      <div 
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse 100% 80% at 50% 0%, rgba(245, 158, 11, 0.06) 0%, transparent 50%),
            radial-gradient(ellipse 80% 50% at 100% 100%, rgba(255, 90, 95, 0.05) 0%, transparent 50%),
            #F7F7F9
          `,
        }}
      />

      {/* Content */}
      <div className="relative z-10 min-h-[100dvh] flex flex-col">
        {/* Header */}
        <header className="px-4 pt-12 pb-6">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-8"
          >
            <p className="text-caption text-secondary mb-2">
              {new Date().toLocaleDateString('nl-BE', { 
                weekday: 'long', 
                day: 'numeric', 
                month: 'long' 
              })}
            </p>
            <h1 className="text-2xl font-bold text-primary">
              XINORI
            </h1>
            <p className="text-body text-secondary mt-1">
              App Launcher
            </p>
          </motion.div>

          {/* Spotlight Search Bar */}
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            onClick={() => setShowSearch(true)}
            className="w-full max-w-sm mx-auto flex items-center gap-3 px-4 py-3 rounded-2xl"
            style={{
              background: 'rgba(255,255,255,0.7)',
              backdropFilter: 'saturate(180%) blur(20px)',
              WebkitBackdropFilter: 'saturate(180%) blur(20px)',
              border: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
            }}
          >
            <Search className="w-5 h-5 text-secondary" />
            <span className="text-body text-secondary">Search apps...</span>
          </motion.button>
        </header>

        {/* App Grid - Centered */}
        <main className="flex-1 flex items-center justify-center px-4 py-8">
          <div className="flex flex-wrap justify-center gap-10 max-w-md">
            {APPS.map((app, index) => (
              <AppIcon
                key={app.id}
                app={app}
                index={index}
                onClick={() => handleAppClick(app.href, app.external)}
              />
            ))}
          </div>
        </main>

        {/* Footer with Xinori link */}
        <footer className="px-4 pb-10">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-center"
          >
            <a
              href="https://xinori.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-caption text-secondary hover:text-primary transition-colors"
            >
              <span>Powered by</span>
              <span className="font-medium">Xinori</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </motion.div>
        </footer>
      </div>

      {/* Spotlight Search Modal */}
      <SpotlightSearch
        isOpen={showSearch}
        onClose={() => setShowSearch(false)}
        onSelect={handleAppClick}
      />
    </div>
  )
}
