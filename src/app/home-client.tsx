'use client'

import { useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { useIslandStore } from '@/store/island-store'
import { SearchBar } from '@/components/search-bar'
import { ProductRow } from '@/components/product-row'
import { ProductDetailDrawer } from '@/components/product-detail-drawer'
import { AddProductSheet } from '@/components/add-product-sheet'
import { syncFromSyrve, refreshStockFromSyrve } from '@/app/actions/sync'
import type { Profile, Organization, Product } from '@/lib/supabase/types'
import { Package, AlertCircle, RefreshCw, Plus, Server, ArrowRight, FileDown } from 'lucide-react'
import { PDFExportButton } from '@/components/pdf-export-button'

interface HomeClientProps {
  profile: Profile
  organization: Organization
  productsByCategory: Record<string, Product[]>
}

function groupByCategory(products: Product[]): Record<string, Product[]> {
  return products.reduce((acc, product) => {
    const category = product.category || 'Uncategorized'
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push(product)
    return acc
  }, {} as Record<string, Product[]>)
}

export function HomeClient({
  profile,
  organization,
  productsByCategory: initialProducts,
}: HomeClientProps) {
  const router = useRouter()
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isAddSheetOpen, setIsAddSheetOpen] = useState(false)
  
  // Use real products only - no mock data
  const [products, setProducts] = useState<Product[]>(() => {
    return Object.values(initialProducts).flat()
  })

  // Check if Syrve is configured
  const syrveConfig = organization.syrve_config as { apiLogin?: string } | null
  const hasSyrveConfig = Boolean(syrveConfig?.apiLogin)

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products
    
    const query = searchQuery.toLowerCase()
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.sku?.toLowerCase().includes(query) ||
        p.category?.toLowerCase().includes(query)
    )
  }, [products, searchQuery])

  // Group filtered products by category
  const groupedProducts = useMemo(() => {
    return groupByCategory(filteredProducts)
  }, [filteredProducts])

  // Calculate stats
  const stats = useMemo(() => {
    const lowStock = products.filter(p => p.stock_actual < p.stock_par_min)
    return {
      total: products.length,
      lowStock: lowStock.length,
    }
  }, [products])

  // Sync from Syrve handler
  const handleSyrveSync = useCallback(async () => {
    if (!hasSyrveConfig) {
      router.push('/settings')
      return
    }

    setIsSyncing(true)
    showLoading('Syncing products from Syrve...')
    
    try {
      const result = await syncFromSyrve()
      
      if (result.success) {
        showSuccess(`Synced: ${result.productsCreated} new, ${result.productsUpdated} updated`)
        router.refresh()
      } else {
        showError(result.error || 'Sync failed')
      }
    } catch (error) {
      showError('Failed to sync with Syrve')
    } finally {
      setIsSyncing(false)
    }
  }, [hasSyrveConfig, router, showLoading, showSuccess, showError])

  // Refresh stock handler
  const handleRefresh = useCallback(async () => {
    if (!hasSyrveConfig) {
      // Just refresh the page if no Syrve
      router.refresh()
      return
    }

    setIsRefreshing(true)
    showLoading('Refreshing stock levels...')
    
    try {
      const result = await refreshStockFromSyrve()
      
      if (result.success) {
        showSuccess(`Updated ${result.productsUpdated} products`)
        router.refresh()
      } else {
        showError(result.error || 'Refresh failed')
      }
    } catch (error) {
      showError('Failed to refresh stock')
    } finally {
      setIsRefreshing(false)
    }
  }, [hasSyrveConfig, router, showLoading, showSuccess, showError])

  // Product selection handler
  const handleProductClick = useCallback((product: Product) => {
    setSelectedProduct(product)
    setIsDrawerOpen(true)
  }, [])

  // Close drawer handler
  const handleCloseDrawer = useCallback(() => {
    setIsDrawerOpen(false)
    setTimeout(() => setSelectedProduct(null), 300)
  }, [])

  // Handle product update from drawer
  const handleProductUpdate = useCallback(() => {
    router.refresh()
  }, [router])

  // Handle new product added
  const handleProductAdded = useCallback(() => {
    setIsAddSheetOpen(false)
    router.refresh()
  }, [router])

  const categories = Object.keys(groupedProducts).sort()
  const hasProducts = products.length > 0
  const hasResults = categories.length > 0

  return (
    <div className="min-h-full">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl">
        <div className="px-4 pt-4 pb-3">
          {/* Title Row */}
          <div className="flex items-end justify-between mb-4">
            <div>
              <p className="text-caption text-secondary">{organization.name}</p>
              <h1 className="text-h1 text-primary">Inventory</h1>
            </div>
            
            <div className="flex items-center gap-2">
              {/* Stats Badge */}
              {stats.lowStock > 0 && (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 rounded-full"
                >
                  <AlertCircle className="w-4 h-4 text-accent" />
                  <span className="text-caption font-medium text-accent">
                    {stats.lowStock} low
                  </span>
                </motion.div>
              )}
              
              {/* Add Product Button */}
              <button
                onClick={() => setIsAddSheetOpen(true)}
                className="p-2 rounded-full bg-accent/10 active:bg-accent/20 transition-colors"
              >
                <Plus className="w-5 h-5 text-accent" />
              </button>
              
              {/* Refresh Button */}
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2 rounded-full bg-primary/5 active:bg-primary/10 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-5 h-5 text-primary ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Search Bar */}
          {hasProducts && (
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search products..."
            />
          )}
          
          {/* PDF Export Action - Prominent placement */}
          {hasProducts && (
            <div className="mt-3">
              <PDFExportButton 
                products={products} 
                organizationName={organization.name} 
              />
            </div>
          )}
        </div>
        
        {/* Divider */}
        <div className="h-px bg-border/50" />
      </div>

      {/* Content */}
      <div className="px-4 py-4 pb-24">
        <AnimatePresence mode="wait">
          {hasProducts && hasResults ? (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
            >
              {categories.map((category) => {
                const categoryProducts = groupedProducts[category]
                
                return (
                  <section key={category}>
                    {/* Category Header */}
                    <div className="flex items-center justify-between mb-2 px-1">
                      <p className="text-caption text-secondary uppercase tracking-wide font-medium">
                        {category}
                      </p>
                      <p className="text-caption text-secondary">
                        {categoryProducts.length} item{categoryProducts.length !== 1 ? 's' : ''}
                      </p>
                    </div>

                    {/* iOS Settings-style Grouped List */}
                    <div className="bg-surface rounded-large border border-border shadow-card overflow-hidden">
                      {categoryProducts.map((product, index) => (
                        <ProductRow
                          key={product.id}
                          product={product}
                          isFirst={index === 0}
                          isLast={index === categoryProducts.length - 1}
                          index={index}
                          onClick={() => handleProductClick(product)}
                        />
                      ))}
                    </div>
                  </section>
                )
              })}
            </motion.div>
          ) : hasProducts && !hasResults ? (
            // Search returned no results
            <motion.div
              key="no-search-results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-16"
            >
              <div className="w-16 h-16 bg-primary/5 rounded-full flex items-center justify-center mb-4">
                <Package className="w-8 h-8 text-secondary" />
              </div>
              <p className="text-body text-primary font-medium">No results found</p>
              <p className="text-caption text-secondary mt-1 text-center">
                Try a different search term
              </p>
            </motion.div>
          ) : (
            // Empty state - no products at all
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-12"
            >
              <div className="w-20 h-20 bg-accent/10 rounded-full flex items-center justify-center mb-6">
                <Package className="w-10 h-10 text-accent" />
              </div>
              
              <h2 className="text-h1 text-primary mb-2">No products yet</h2>
              <p className="text-body text-secondary text-center max-w-xs mb-8">
                Add products manually or sync from your POS system to get started.
              </p>

              <div className="w-full max-w-sm space-y-3">
                {/* Add Product Manually */}
                <button
                  onClick={() => setIsAddSheetOpen(true)}
                  className="w-full flex items-center justify-between p-4 bg-surface rounded-large border border-border shadow-card active:scale-[0.98] transition-transform"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
                      <Plus className="w-5 h-5 text-accent" />
                    </div>
                    <div className="text-left">
                      <p className="text-body font-medium text-primary">Add Product</p>
                      <p className="text-caption text-secondary">Create manually</p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-secondary" />
                </button>

                {/* Sync from Syrve */}
                <button
                  onClick={handleSyrveSync}
                  disabled={isSyncing}
                  className="w-full flex items-center justify-between p-4 bg-surface rounded-large border border-border shadow-card active:scale-[0.98] transition-transform disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/5 rounded-full flex items-center justify-center">
                      <Server className="w-5 h-5 text-primary" />
                    </div>
                    <div className="text-left">
                      <p className="text-body font-medium text-primary">Sync from Syrve</p>
                      <p className="text-caption text-secondary">
                        {hasSyrveConfig ? 'Import from POS' : 'Configure in Settings'}
                      </p>
                    </div>
                  </div>
                  {isSyncing ? (
                    <RefreshCw className="w-5 h-5 text-secondary animate-spin" />
                  ) : (
                    <ArrowRight className="w-5 h-5 text-secondary" />
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Product Detail Drawer */}
      <ProductDetailDrawer
        product={selectedProduct}
        orgId={organization.id}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onUpdate={handleProductUpdate}
      />

      {/* Add Product Sheet */}
      <AddProductSheet
        orgId={organization.id}
        isOpen={isAddSheetOpen}
        onClose={() => setIsAddSheetOpen(false)}
        onProductAdded={handleProductAdded}
      />
    </div>
  )
}
