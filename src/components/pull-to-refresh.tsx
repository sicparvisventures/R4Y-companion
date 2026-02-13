'use client'

import { useState, useRef, useCallback, type ReactNode } from 'react'
import { motion, useMotionValue, useTransform, animate } from 'framer-motion'
import { Loader2 } from 'lucide-react'

interface PullToRefreshProps {
  children: ReactNode
  onRefresh: () => Promise<void>
  threshold?: number
}

export function PullToRefresh({ 
  children, 
  onRefresh, 
  threshold = 80 
}: PullToRefreshProps) {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isPulling, setIsPulling] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const startY = useRef(0)
  const currentY = useRef(0)
  
  const pullDistance = useMotionValue(0)
  const pullProgress = useTransform(pullDistance, [0, threshold], [0, 1])
  const indicatorOpacity = useTransform(pullDistance, [0, 40], [0, 1])
  const indicatorScale = useTransform(pullDistance, [0, threshold], [0.5, 1])
  const indicatorRotation = useTransform(pullDistance, [0, threshold], [0, 180])

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (isRefreshing) return
    
    const container = containerRef.current
    if (!container || container.scrollTop > 0) return
    
    startY.current = e.touches[0].clientY
    setIsPulling(true)
  }, [isRefreshing])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling || isRefreshing) return
    
    const container = containerRef.current
    if (!container || container.scrollTop > 0) {
      pullDistance.set(0)
      return
    }
    
    currentY.current = e.touches[0].clientY
    const diff = currentY.current - startY.current
    
    if (diff > 0) {
      // Apply resistance - pull gets harder as you go
      const resistance = 0.5
      const dampedDiff = diff * resistance
      pullDistance.set(Math.min(dampedDiff, threshold * 1.5))
    }
  }, [isPulling, isRefreshing, pullDistance, threshold])

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling) return
    setIsPulling(false)
    
    const distance = pullDistance.get()
    
    if (distance >= threshold && !isRefreshing) {
      setIsRefreshing(true)
      animate(pullDistance, threshold, { duration: 0.2 })
      
      try {
        await onRefresh()
      } finally {
        setIsRefreshing(false)
        animate(pullDistance, 0, { duration: 0.3 })
      }
    } else {
      animate(pullDistance, 0, { duration: 0.3 })
    }
  }, [isPulling, isRefreshing, onRefresh, pullDistance, threshold])

  return (
    <div className="relative h-full overflow-hidden">
      {/* Pull indicator */}
      <motion.div
        className="absolute left-0 right-0 flex justify-center z-10 pointer-events-none"
        style={{ 
          top: 60,
          opacity: indicatorOpacity,
        }}
      >
        <motion.div
          className="w-10 h-10 bg-surface border border-border rounded-full flex items-center justify-center shadow-elevated"
          style={{ scale: indicatorScale }}
        >
          {isRefreshing ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Loader2 className="w-5 h-5 text-accent" />
            </motion.div>
          ) : (
            <motion.svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-accent"
              style={{ rotate: indicatorRotation }}
            >
              <path d="M12 5v14M19 12l-7 7-7-7" />
            </motion.svg>
          )}
        </motion.div>
      </motion.div>

      {/* Content */}
      <motion.div
        ref={containerRef}
        className="h-full overflow-y-auto scrollbar-hide touch-pan-y"
        style={{ y: pullDistance }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {children}
      </motion.div>
    </div>
  )
}

