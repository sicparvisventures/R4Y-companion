'use client'

import { motion } from 'framer-motion'

interface SkeletonProps {
  className?: string
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <motion.div
      className={`bg-border/50 rounded-card overflow-hidden relative ${className}`}
      initial={{ opacity: 0.5 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
        animate={{ x: ['-100%', '100%'] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
      />
    </motion.div>
  )
}

export function ProductRowSkeleton() {
  return (
    <div className="bg-surface flex items-center gap-3 px-4 py-3 border-b border-border last:border-b-0">
      <div className="flex-1 min-w-0">
        <Skeleton className="h-5 w-32 mb-2" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
      <Skeleton className="h-5 w-5 rounded" />
    </div>
  )
}

export function ProductListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="bg-surface rounded-card border border-border overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <ProductRowSkeleton key={i} />
      ))}
    </div>
  )
}

export function CategorySkeleton() {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-12" />
      </div>
      <ProductListSkeleton count={3} />
    </section>
  )
}

export function InventorySkeleton() {
  return (
    <div className="space-y-6">
      <CategorySkeleton />
      <CategorySkeleton />
      <CategorySkeleton />
    </div>
  )
}

export function InsightCardSkeleton() {
  return (
    <div className="bg-surface rounded-card border border-border p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <Skeleton className="h-5 w-32 mb-2" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-8 w-16 rounded-full" />
      </div>
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-3/4 mb-4" />
      <Skeleton className="h-10 w-full rounded-standard" />
    </div>
  )
}

export function HealthScoreSkeleton() {
  return (
    <div className="bg-surface rounded-card border border-border p-6">
      <div className="flex items-center gap-6">
        <Skeleton className="w-32 h-32 rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-5 w-32 mb-3" />
          <div className="flex gap-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function OrderItemSkeleton() {
  return (
    <div className="bg-surface rounded-card border border-border p-4">
      <div className="flex items-center gap-4">
        <Skeleton className="w-16 h-16 rounded-standard" />
        <div className="flex-1">
          <Skeleton className="h-5 w-32 mb-2" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-10 w-24 rounded-standard" />
      </div>
    </div>
  )
}

