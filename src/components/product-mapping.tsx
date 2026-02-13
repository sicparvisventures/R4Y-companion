'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import {
  getProductMappings,
  getHaviCatalog,
  autoMapProducts,
  updateMapping,
  confirmMapping,
  deleteMapping,
} from '@/app/actions/mappings'
import type { ProductMapping, HaviCatalogItem } from '@/lib/supabase/types'
import {
  Link2,
  Unlink,
  Sparkles,
  RefreshCw,
  Check,
  X,
  ChevronDown,
  Search,
  AlertCircle,
  CheckCircle,
  Package,
  ArrowRight,
  Trash2,
} from 'lucide-react'

interface ProductMappingProps {
  onClose?: () => void
}

// Confidence badge colors
function ConfidenceBadge({ score, isConfirmed }: { score: number; isConfirmed: boolean }) {
  if (isConfirmed) {
    return (
      <span className="px-2 py-0.5 bg-success/10 text-success text-xs font-medium rounded-full flex items-center gap-1">
        <CheckCircle className="w-3 h-3" />
        Bevestigd
      </span>
    )
  }

  let colorClass = 'bg-error/10 text-error'
  if (score >= 70) colorClass = 'bg-success/10 text-success'
  else if (score >= 50) colorClass = 'bg-warning/10 text-warning'

  return (
    <span className={`px-2 py-0.5 ${colorClass} text-xs font-medium rounded-full`}>
      {score}%
    </span>
  )
}

// HAVI Dropdown Selector
function HaviSelector({
  catalog,
  selectedId,
  onSelect,
  disabled,
}: {
  catalog: HaviCatalogItem[]
  selectedId: string | null
  onSelect: (item: HaviCatalogItem | null) => void
  disabled?: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')

  const filteredCatalog = catalog.filter(
    item =>
      item.description.toLowerCase().includes(search.toLowerCase()) ||
      item.product_code.toLowerCase().includes(search.toLowerCase())
  )

  const selectedItem = catalog.find(c => c.product_code === selectedId)

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 bg-background border border-border rounded-standard text-left text-body transition-colors ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-accent/50'
        }`}
      >
        <span className={selectedItem ? 'text-primary' : 'text-secondary'}>
          {selectedItem ? selectedItem.description : 'Selecteer HAVI product...'}
        </span>
        <ChevronDown className={`w-4 h-4 text-secondary transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-full left-0 right-0 mt-1 bg-surface border border-border rounded-card shadow-elevated z-50 max-h-64 overflow-hidden flex flex-col"
            >
              {/* Search */}
              <div className="p-2 border-b border-border">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" />
                  <input
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Zoek product..."
                    className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-standard text-body text-primary placeholder:text-secondary focus:outline-none focus:border-accent"
                    autoFocus
                  />
                </div>
              </div>

              {/* Options */}
              <div className="overflow-y-auto flex-1">
                {/* Clear option */}
                <button
                  type="button"
                  onClick={() => {
                    onSelect(null)
                    setIsOpen(false)
                    setSearch('')
                  }}
                  className="w-full px-3 py-2 text-left text-body text-secondary hover:bg-primary/5 flex items-center gap-2"
                >
                  <Unlink className="w-4 h-4" />
                  Geen mapping
                </button>

                {filteredCatalog.map(item => (
                  <button
                    key={item.product_code}
                    type="button"
                    onClick={() => {
                      onSelect(item)
                      setIsOpen(false)
                      setSearch('')
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-primary/5 ${
                      item.product_code === selectedId ? 'bg-accent/5' : ''
                    }`}
                  >
                    <p className="text-body text-primary truncate">{item.description}</p>
                    <p className="text-caption text-secondary">
                      {item.product_code} {item.pack_size && `- ${item.pack_size}`}
                    </p>
                  </button>
                ))}

                {filteredCatalog.length === 0 && (
                  <p className="px-3 py-4 text-body text-secondary text-center">
                    Geen producten gevonden
                  </p>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

// Single mapping row
function MappingRow({
  mapping,
  catalog,
  onUpdate,
  onConfirm,
  onDelete,
}: {
  mapping: ProductMapping
  catalog: HaviCatalogItem[]
  onUpdate: (syrveId: string, haviId: string | null, haviName: string | null) => Promise<void>
  onConfirm: (syrveId: string) => Promise<void>
  onDelete: (syrveId: string) => Promise<void>
}) {
  const [updating, setUpdating] = useState(false)

  const handleSelect = async (item: HaviCatalogItem | null) => {
    setUpdating(true)
    await onUpdate(mapping.syrve_id, item?.product_code || null, item?.description || null)
    setUpdating(false)
  }

  const handleConfirm = async () => {
    setUpdating(true)
    await onConfirm(mapping.syrve_id)
    setUpdating(false)
  }

  const handleDelete = async () => {
    setUpdating(true)
    await onDelete(mapping.syrve_id)
    setUpdating(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-surface border border-border rounded-card p-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Package className="w-4 h-4 text-accent" />
            <h4 className="text-body font-medium text-primary truncate">
              {mapping.syrve_name}
            </h4>
          </div>
          <p className="text-caption text-secondary">Syrve ID: {mapping.syrve_id}</p>
        </div>
        <ConfidenceBadge score={mapping.confidence_score} isConfirmed={mapping.is_confirmed} />
      </div>

      {/* Mapping visualization */}
      <div className="flex items-center gap-2 mb-3">
        <div className="flex-1 px-3 py-2 bg-primary/5 rounded-standard">
          <p className="text-caption text-secondary">Syrve</p>
          <p className="text-body text-primary truncate">{mapping.syrve_name}</p>
        </div>
        <ArrowRight className="w-5 h-5 text-secondary flex-shrink-0" />
        <div className="flex-1">
          <HaviSelector
            catalog={catalog}
            selectedId={mapping.havi_id}
            onSelect={handleSelect}
            disabled={updating}
          />
        </div>
      </div>

      {/* HAVI details if mapped */}
      {mapping.havi_id && (
        <div className="flex items-center gap-4 mb-3 text-caption text-secondary">
          {mapping.havi_pack_size && <span>Pack: {mapping.havi_pack_size}</span>}
          {mapping.havi_unit_price && <span>Prijs: EUR {mapping.havi_unit_price.toFixed(2)}</span>}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-border">
        {!mapping.is_confirmed && mapping.havi_id && (
          <button
            onClick={handleConfirm}
            disabled={updating}
            className="flex-1 flex items-center justify-center gap-2 py-2 bg-success/10 text-success rounded-standard text-sm font-medium disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            Bevestigen
          </button>
        )}
        <button
          onClick={handleDelete}
          disabled={updating}
          className="flex items-center justify-center gap-2 px-3 py-2 bg-error/10 text-error rounded-standard text-sm font-medium disabled:opacity-50"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  )
}

export function ProductMapping({ onClose }: ProductMappingProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [mappings, setMappings] = useState<ProductMapping[]>([])
  const [catalog, setCatalog] = useState<HaviCatalogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [autoMapping, setAutoMapping] = useState(false)
  const [filter, setFilter] = useState<'all' | 'unmapped' | 'unconfirmed'>('all')

  // Load data
  const loadData = useCallback(async () => {
    setLoading(true)

    const [mappingsResult, catalogResult] = await Promise.all([
      getProductMappings(),
      getHaviCatalog(),
    ])

    if (mappingsResult.success && mappingsResult.data) {
      setMappings(mappingsResult.data)
    }

    if (catalogResult.success && catalogResult.data) {
      setCatalog(catalogResult.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Auto-map with AI
  const handleAutoMap = async () => {
    setAutoMapping(true)
    showLoading('AI analyseert producten...')

    const result = await autoMapProducts()

    if (result.success) {
      showSuccess(`${result.mapped} producten gematcht`)
      await loadData()
    } else {
      showError(result.error || 'Auto-map mislukt')
    }

    setAutoMapping(false)
  }

  // Update mapping
  const handleUpdate = async (syrveId: string, haviId: string | null, haviName: string | null) => {
    const result = await updateMapping(syrveId, haviId, haviName)
    if (result.success) {
      showSuccess('Mapping bijgewerkt')
      await loadData()
    } else {
      showError(result.error || 'Update mislukt')
    }
  }

  // Confirm mapping
  const handleConfirm = async (syrveId: string) => {
    const result = await confirmMapping(syrveId)
    if (result.success) {
      showSuccess('Mapping bevestigd')
      await loadData()
    } else {
      showError(result.error || 'Bevestiging mislukt')
    }
  }

  // Delete mapping
  const handleDelete = async (syrveId: string) => {
    const result = await deleteMapping(syrveId)
    if (result.success) {
      showSuccess('Mapping verwijderd')
      await loadData()
    } else {
      showError(result.error || 'Verwijderen mislukt')
    }
  }

  // Filter mappings
  const filteredMappings = mappings.filter(m => {
    if (filter === 'unmapped') return !m.havi_id
    if (filter === 'unconfirmed') return !m.is_confirmed && m.havi_id
    return true
  })

  // Stats
  const mappedCount = mappings.filter(m => m.havi_id).length
  const confirmedCount = mappings.filter(m => m.is_confirmed).length
  const unmappedCount = mappings.filter(m => !m.havi_id).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-accent/10 rounded-card flex items-center justify-center">
            <Link2 className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h2 className="text-body font-semibold text-primary">Product Mappings</h2>
            <p className="text-caption text-secondary">Syrve - HAVI koppeling</p>
          </div>
        </div>

        <button
          onClick={loadData}
          disabled={loading}
          className="p-2 rounded-full bg-primary/5 active:bg-primary/10 transition-colors"
        >
          <RefreshCw className={`w-5 h-5 text-primary ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-card p-3 text-center">
          <p className="text-h2 text-primary font-semibold">{mappings.length}</p>
          <p className="text-caption text-secondary">Totaal</p>
        </div>
        <div className="bg-surface border border-border rounded-card p-3 text-center">
          <p className="text-h2 text-success font-semibold">{confirmedCount}</p>
          <p className="text-caption text-secondary">Bevestigd</p>
        </div>
        <div className="bg-surface border border-border rounded-card p-3 text-center">
          <p className="text-h2 text-warning font-semibold">{unmappedCount}</p>
          <p className="text-caption text-secondary">Niet gekoppeld</p>
        </div>
      </div>

      {/* Auto-map button */}
      <button
        onClick={handleAutoMap}
        disabled={autoMapping || loading}
        className="w-full flex items-center justify-center gap-3 py-3 bg-gradient-to-r from-accent to-accent/80 text-white rounded-card text-body font-semibold disabled:opacity-50 active:scale-[0.98] transition-transform"
      >
        {autoMapping ? (
          <RefreshCw className="w-5 h-5 animate-spin" />
        ) : (
          <Sparkles className="w-5 h-5" />
        )}
        <span>{autoMapping ? 'AI analyseert...' : 'Auto-Map met AI'}</span>
      </button>

      {/* Filter tabs */}
      <div className="flex gap-2 p-1 bg-primary/5 rounded-card">
        {[
          { id: 'all', label: 'Alle' },
          { id: 'unmapped', label: 'Niet gekoppeld' },
          { id: 'unconfirmed', label: 'Te bevestigen' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`flex-1 py-2 rounded-standard text-sm font-medium transition-colors ${
              filter === tab.id
                ? 'bg-surface text-primary shadow-sm'
                : 'text-secondary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mappings list */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-accent animate-spin mb-3" />
          <p className="text-body text-secondary">Laden...</p>
        </div>
      ) : filteredMappings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-12 h-12 bg-primary/5 rounded-full flex items-center justify-center mb-3">
            {filter === 'all' ? (
              <Package className="w-6 h-6 text-secondary" />
            ) : (
              <CheckCircle className="w-6 h-6 text-success" />
            )}
          </div>
          <p className="text-body text-primary font-medium">
            {filter === 'all'
              ? 'Geen mappings gevonden'
              : filter === 'unmapped'
              ? 'Alle producten zijn gekoppeld'
              : 'Alle mappings zijn bevestigd'}
          </p>
          <p className="text-caption text-secondary mt-1">
            {filter === 'all' && 'Sync eerst producten van Syrve'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMappings.map(mapping => (
            <MappingRow
              key={mapping.id}
              mapping={mapping}
              catalog={catalog}
              onUpdate={handleUpdate}
              onConfirm={handleConfirm}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* HAVI catalog info */}
      {catalog.length > 0 && (
        <p className="text-caption text-secondary text-center">
          {catalog.length} producten in HAVI catalogus
        </p>
      )}
    </div>
  )
}

