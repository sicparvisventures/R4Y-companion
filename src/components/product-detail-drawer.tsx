'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { updateParLevel, updateProductPhoto, findProductPhotoWithAI } from '@/app/actions/products'
import { uploadProductPhoto, validateImageFile } from '@/lib/supabase/storage'
import type { Product } from '@/lib/supabase/types'
import {
  X,
  Sparkles,
  Plus,
  Minus,
  Check,
  Package,
  Loader2,
  Upload,
} from 'lucide-react'

interface ProductDetailDrawerProps {
  product: Product | null
  orgId: string
  isOpen: boolean
  onClose: () => void
  onUpdate?: () => void
}

export function ProductDetailDrawer({
  product,
  orgId,
  isOpen,
  onClose,
  onUpdate,
}: ProductDetailDrawerProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [parLevel, setParLevel] = useState(product?.stock_par_min || 0)
  const [parEditing, setParEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [searchingPhoto, setSearchingPhoto] = useState(false)
  const [photoUrl, setPhotoUrl] = useState(product?.photo_url || null)

  // Reset state when product changes
  useEffect(() => {
    if (product) {
      setParLevel(product.stock_par_min)
      setPhotoUrl(product.photo_url)
      setParEditing(false)
    }
  }, [product])

  // Handle par level save
  const handleSavePar = useCallback(async () => {
    if (!product || parLevel === product.stock_par_min) {
      setParEditing(false)
      return
    }

    setSaving(true)
    showLoading('Saving...')

    const result = await updateParLevel(product.id, parLevel)

    if (result.success) {
      showSuccess('Par level updated')
      setParEditing(false)
      onUpdate?.()
    } else {
      showError(result.error || 'Failed to save')
      setParLevel(product.stock_par_min)
    }

    setSaving(false)
  }, [product, parLevel, showLoading, showSuccess, showError, onUpdate])

  // Handle photo upload
  const handlePhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !product) return

    // Validate file
    const validation = validateImageFile(file)
    if (!validation.valid) {
      showError(validation.error || 'Invalid file')
      return
    }

    setUploadingPhoto(true)
    showLoading('Uploading photo...')

    const { url, error } = await uploadProductPhoto(file, product.id, orgId)

    if (error || !url) {
      showError(error || 'Upload failed')
      setUploadingPhoto(false)
      return
    }

    // Update product with new photo URL
    const result = await updateProductPhoto(product.id, url)

    if (result.success) {
      setPhotoUrl(url)
      showSuccess('Photo uploaded')
      onUpdate?.()
    } else {
      showError(result.error || 'Failed to save photo')
    }

    setUploadingPhoto(false)
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [product, orgId, showLoading, showSuccess, showError, onUpdate])

  // Handle AI photo search
  const handleAIPhotoSearch = useCallback(async () => {
    if (!product) return

    setSearchingPhoto(true)
    showLoading('Finding photo with AI...')

    const result = await findProductPhotoWithAI(
      product.id,
      product.name,
      product.category
    )

    if (result.success && result.imageUrl) {
      setPhotoUrl(result.imageUrl)
      showSuccess('Photo found')
      onUpdate?.()
    } else {
      showError(result.error || 'No photo found')
    }

    setSearchingPhoto(false)
  }, [product, showLoading, showSuccess, showError, onUpdate])

  if (!product) return null

  const isLowStock = product.stock_actual < product.stock_par_min
  const stockPercentage = product.stock_par_min > 0 
    ? Math.round((product.stock_actual / product.stock_par_min) * 100)
    : 100

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-50"
            onClick={onClose}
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
                <h2 className="text-h1 text-primary truncate">{product.name}</h2>
                {product.sku && (
                  <p className="text-caption text-secondary mt-1">{product.sku}</p>
                )}
              </div>
              <button
                onClick={onClose}
                className="p-2 -mr-2 -mt-1 text-secondary hover:text-primary transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-6 pb-8">
              {/* Photo Section */}
              <section className="mb-8">
                <div className="relative aspect-square w-full max-w-[280px] mx-auto rounded-2xl overflow-hidden bg-surface border border-border">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-secondary">
                      <Package className="w-16 h-16 mb-3 opacity-30" />
                      <p className="text-caption">No photo</p>
                    </div>
                  )}

                  {/* Upload overlay */}
                  {(uploadingPhoto || searchingPhoto) && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <Loader2 className="w-8 h-8 text-white animate-spin" />
                    </div>
                  )}
                </div>

                {/* Photo Actions */}
                <div className="flex gap-3 mt-4 max-w-[280px] mx-auto">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto || searchingPhoto}
                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-surface border border-border rounded-xl text-sm font-medium text-primary disabled:opacity-50 transition-colors hover:bg-primary/5"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload</span>
                  </button>

                  {!photoUrl && (
                    <button
                      onClick={handleAIPhotoSearch}
                      disabled={uploadingPhoto || searchingPhoto}
                      className="flex-1 flex items-center justify-center gap-2 py-3 bg-accent/10 border border-accent/20 rounded-xl text-sm font-medium text-accent disabled:opacity-50 transition-colors hover:bg-accent/20"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Find with AI</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Stock Level Section */}
              <section className="mb-8">
                <h3 className="text-caption text-secondary uppercase tracking-wide font-medium mb-4">
                  Current Stock
                </h3>
                
                <div className="bg-surface border border-border rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-body text-secondary">Actual</span>
                    <span className={`text-2xl font-bold ${
                      isLowStock ? 'text-accent' : 'text-primary'
                    }`}>
                      {product.stock_actual}
                    </span>
                  </div>

                  {/* Stock Bar */}
                  <div className="h-2 bg-border rounded-full overflow-hidden mb-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(stockPercentage, 100)}%` }}
                      transition={{ duration: 0.5, ease: 'easeOut' }}
                      className={`h-full rounded-full ${
                        isLowStock ? 'bg-accent' : 'bg-green-500'
                      }`}
                    />
                  </div>

                  <p className="text-caption text-secondary text-right">
                    {stockPercentage}% of par level
                  </p>
                </div>
              </section>

              {/* Par Level Section */}
              <section className="mb-8">
                <h3 className="text-caption text-secondary uppercase tracking-wide font-medium mb-4">
                  Par Level (Minimum)
                </h3>
                
                <div className="bg-surface border border-border rounded-2xl p-5">
                  {parEditing ? (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => setParLevel(Math.max(0, parLevel - 1))}
                          className="w-12 h-12 flex items-center justify-center rounded-xl bg-primary/5 text-primary"
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        
                        <input
                          type="number"
                          value={parLevel}
                          onChange={(e) => setParLevel(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-20 text-center text-2xl font-bold text-primary bg-transparent border-b-2 border-accent outline-none"
                        />
                        
                        <button
                          onClick={() => setParLevel(parLevel + 1)}
                          className="w-12 h-12 flex items-center justify-center rounded-xl bg-primary/5 text-primary"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>

                      <button
                        onClick={handleSavePar}
                        disabled={saving}
                        className="w-12 h-12 flex items-center justify-center rounded-xl bg-accent text-white"
                      >
                        {saving ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Check className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setParEditing(true)}
                      className="w-full flex items-center justify-between group"
                    >
                      <span className="text-body text-secondary">Minimum stock level</span>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-bold text-primary">
                          {product.stock_par_min}
                        </span>
                        <span className="text-caption text-secondary opacity-0 group-hover:opacity-100 transition-opacity">
                          Edit
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              </section>

              {/* Category Section */}
              {product.category && (
                <section className="mb-8">
                  <h3 className="text-caption text-secondary uppercase tracking-wide font-medium mb-4">
                    Category
                  </h3>
                  
                  <div className="bg-surface border border-border rounded-2xl px-5 py-4">
                    <span className="text-body text-primary">{product.category}</span>
                  </div>
                </section>
              )}

              {/* Bottom spacing */}
              <div className="h-8" />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

