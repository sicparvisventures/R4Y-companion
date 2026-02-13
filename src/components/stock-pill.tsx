'use client'

import { motion } from 'framer-motion'

interface StockPillProps {
  actual: number
  parMin: number
}

export function StockPill({ actual, parMin }: StockPillProps) {
  const isLowStock = actual < parMin
  const percentage = parMin > 0 ? (actual / parMin) * 100 : 100
  
  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={`relative px-3 py-1.5 rounded-full text-sm font-semibold tabular-nums ${
        isLowStock 
          ? 'bg-accent/15 text-accent' 
          : 'bg-primary/5 text-primary'
      }`}
    >
      <span>{actual}</span>
      <span className="text-secondary/60 mx-0.5">/</span>
      <span className={isLowStock ? 'text-accent/60' : 'text-secondary'}>{parMin}</span>
    </motion.div>
  )
}

