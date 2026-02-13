'use client'

import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { StockPill } from './stock-pill'
import type { Product } from '@/lib/supabase/types'

interface ProductRowProps {
  product: Product
  isFirst: boolean
  isLast: boolean
  index: number
  onClick?: () => void
}

export function ProductRow({ product, isFirst, isLast, index, onClick }: ProductRowProps) {
  const isLowStock = product.stock_actual < product.stock_par_min

  return (
    <motion.button
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      onClick={onClick}
      className={`w-full bg-surface flex items-center gap-3 px-4 py-3 active:bg-primary/[0.03] transition-colors cursor-pointer text-left ${
        isFirst ? 'rounded-t-large' : ''
      } ${isLast ? 'rounded-b-large' : ''} ${!isLast ? 'border-b border-border' : ''}`}
    >
      {/* Product Info */}
      <div className="flex-1 min-w-0">
        <p className={`text-body font-medium truncate ${
          isLowStock ? 'text-primary' : 'text-primary'
        }`}>
          {product.name}
        </p>
        {product.sku && (
          <p className="text-caption text-secondary mt-0.5">
            {product.sku}
          </p>
        )}
      </div>

      {/* Stock Pill */}
      <StockPill actual={product.stock_actual} parMin={product.stock_par_min} />

      {/* Chevron */}
      <ChevronRight className="w-5 h-5 text-secondary/40 flex-shrink-0" />
    </motion.button>
  )
}

