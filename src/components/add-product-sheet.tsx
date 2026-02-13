'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { createProduct } from '@/app/actions/products'
import {
  X,
  Package,
  Hash,
  Layers,
  AlertCircle,
  Check,
  Loader2,
} from 'lucide-react'

interface AddProductSheetProps {
  orgId: string
  isOpen: boolean
  onClose: () => void
  onProductAdded: () => void
}

const CATEGORIES = [
  'Bakery',
  'Beverages',
  'Ingredients',
  'Supplies',
  'Dairy',
  'Produce',
  'Other',
]

export function AddProductSheet({
  orgId,
  isOpen,
  onClose,
  onProductAdded,
}: AddProductSheetProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [category, setCategory] = useState('')
  const [stockActual, setStockActual] = useState('')
  const [stockParMin, setStockParMin] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resetForm = () => {
    setName('')
    setSku('')
    setCategory('')
    setStockActual('')
    setStockParMin('')
    setError(null)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!name.trim()) {
      setError('Product name is required')
      return
    }

    setSaving(true)
    setError(null)
    showLoading('Adding product...')

    try {
      const result = await createProduct({
        orgId,
        name: name.trim(),
        sku: sku.trim() || null,
        category: category || 'Other',
        stockActual: parseInt(stockActual) || 0,
        stockParMin: parseInt(stockParMin) || 0,
      })

      if (result.success) {
        showSuccess('Product added')
        resetForm()
        onProductAdded()
      } else {
        setError(result.error || 'Failed to add product')
        showError(result.error || 'Failed to add product')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add product'
      setError(message)
      showError(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/40 z-40"
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 400 }}
            className="fixed inset-x-0 bottom-0 z-50 bg-background rounded-t-[24px] shadow-elevated max-h-[90vh] overflow-hidden"
          >
            {/* Handle */}
            <div className="flex justify-center py-3">
              <div className="w-10 h-1 bg-border rounded-full" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-4 pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
                  <Package className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <h2 className="text-body font-semibold text-primary">Add Product</h2>
                  <p className="text-caption text-secondary">Create a new inventory item</p>
                </div>
              </div>
              <button
                onClick={handleClose}
                className="p-2 rounded-full bg-primary/5 active:bg-primary/10 transition-colors"
              >
                <X className="w-5 h-5 text-primary" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Product Name */}
              <div>
                <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                  Product Name *
                </label>
                <div className="relative">
                  <Package className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Croissant"
                    className="w-full bg-surface border border-border rounded-card pl-12 pr-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  />
                </div>
              </div>

              {/* SKU */}
              <div>
                <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                  SKU / Product Code
                </label>
                <div className="relative">
                  <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary" />
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. BKR-001"
                    className="w-full bg-surface border border-border rounded-card pl-12 pr-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                  Category
                </label>
                <div className="relative">
                  <Layers className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary" />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-surface border border-border rounded-card pl-12 pr-4 py-3 text-body text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors appearance-none"
                  >
                    <option value="">Select category</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Stock Levels */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                    Current Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stockActual}
                    onChange={(e) => setStockActual(e.target.value)}
                    placeholder="0"
                    className="w-full bg-surface border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                    Par Level
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stockParMin}
                    onChange={(e) => setStockParMin(e.target.value)}
                    placeholder="0"
                    className="w-full bg-surface border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  />
                </div>
              </div>

              {/* Error */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-3 p-4 bg-error/10 border border-error/20 rounded-card"
                >
                  <AlertCircle className="w-5 h-5 text-error flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-error">{error}</p>
                </motion.div>
              )}

              {/* Submit Button */}
              <div className="pt-4 pb-safe">
                <button
                  type="submit"
                  disabled={saving || !name.trim()}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-accent text-white rounded-card text-body font-semibold disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-5 h-5" />
                      <span>Add Product</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

