'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { generateInventoryPDF, downloadPDF } from '@/lib/pdf/inventory-report'
import type { Product } from '@/lib/supabase/types'
import { FileDown, X, Check, Loader2 } from 'lucide-react'

interface PDFExportButtonProps {
  products: Product[]
  organizationName: string
}

export function PDFExportButton({ products, organizationName }: PDFExportButtonProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [showOptions, setShowOptions] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  // Get unique categories
  const categories = Array.from(
    new Set(products.map(p => p.category || 'Uncategorized'))
  ).sort()

  const handleExport = async (category?: string) => {
    setGenerating(true)
    showLoading('Generating PDF report...')

    try {
      const filteredProducts = category
        ? products.filter(p => (p.category || 'Uncategorized') === category)
        : products

      const blob = await generateInventoryPDF(filteredProducts, {
        organizationName,
        category,
      })

      const filename = category
        ? `inventory-${category.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.pdf`
        : `inventory-complete-${new Date().toISOString().split('T')[0]}.pdf`

      downloadPDF(blob, filename)
      showSuccess('PDF downloaded')
      setShowOptions(false)
    } catch (error) {
      console.error('PDF generation error:', error)
      showError('Failed to generate PDF')
    } finally {
      setGenerating(false)
    }
  }

  const modalContent = showOptions ? (
    <AnimatePresence>
      <>
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/40 z-50"
          onClick={() => !generating && setShowOptions(false)}
        />

        {/* Drawer */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="fixed bottom-0 left-0 right-0 bg-background rounded-t-[28px] z-50 max-h-[90vh] overflow-hidden flex flex-col"
        >
          {/* Handle */}
          <div className="flex justify-center pt-3 pb-2">
            <div className="w-10 h-1 bg-border rounded-full" />
          </div>

          {/* Header */}
          <div className="flex items-start justify-between px-6 pb-4">
            <div className="flex-1 min-w-0 pr-4">
              <h2 className="text-h1 text-primary">Export PDF Report</h2>
              <p className="text-caption text-secondary mt-1">{products.length} products available</p>
            </div>
            <button
              onClick={() => !generating && setShowOptions(false)}
              className="p-2 -mr-2 -mt-1 text-secondary hover:text-primary transition-colors"
              disabled={generating}
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 pb-8">
            <div className="space-y-3">
              {/* Export All */}
              <button
                onClick={() => handleExport()}
                disabled={generating}
                className="w-full flex items-center justify-between p-4 bg-accent/5 border border-accent/20 rounded-card active:bg-accent/10 transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-accent/20 rounded-full flex items-center justify-center">
                    <FileDown className="w-5 h-5 text-accent" />
                  </div>
                  <div className="text-left">
                    <p className="text-body font-medium text-primary">Complete Inventory</p>
                    <p className="text-caption text-secondary">{products.length} products</p>
                  </div>
                </div>
                {generating && !selectedCategory ? (
                  <Loader2 className="w-5 h-5 text-accent animate-spin" />
                ) : (
                  <Check className="w-5 h-5 text-accent" />
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 py-2">
                <div className="flex-1 h-px bg-border" />
                <span className="text-caption text-secondary">Or by category</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Category options */}
              {categories.map(category => {
                const count = products.filter(
                  p => (p.category || 'Uncategorized') === category
                ).length

                return (
                  <button
                    key={category}
                    onClick={() => {
                      setSelectedCategory(category)
                      handleExport(category)
                    }}
                    disabled={generating}
                    className="w-full flex items-center justify-between p-4 bg-surface border border-border rounded-card active:bg-primary/5 transition-colors disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary/5 rounded-full flex items-center justify-center">
                        <span className="text-body font-semibold text-primary">
                          {category.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="text-left">
                        <p className="text-body font-medium text-primary">{category}</p>
                        <p className="text-caption text-secondary">{count} products</p>
                      </div>
                    </div>
                    {generating && selectedCategory === category ? (
                      <Loader2 className="w-5 h-5 text-primary animate-spin" />
                    ) : (
                      <FileDown className="w-5 h-5 text-secondary" />
                    )}
                  </button>
                )
              })}
            </div>

            {/* Bottom spacing */}
            <div className="h-8" />
          </div>
        </motion.div>
      </>
    </AnimatePresence>
  ) : null

  return (
    <>
      <button
        onClick={() => setShowOptions(true)}
        className="w-full flex items-center justify-between p-3 bg-surface border border-border rounded-card active:bg-primary/5 transition-colors"
        aria-label="Export PDF"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary/5 rounded-full flex items-center justify-center">
            <FileDown className="w-4 h-4 text-primary" />
          </div>
          <div className="text-left">
            <p className="text-body font-medium text-primary">Export PDF Report</p>
            <p className="text-caption text-secondary">{products.length} products</p>
          </div>
        </div>
        <span className="text-caption text-accent font-medium">Export</span>
      </button>

      {typeof window !== 'undefined' && createPortal(modalContent, document.body)}
    </>
  )
}
