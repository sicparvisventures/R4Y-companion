'use client'

import { useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { SearchBar } from '@/components/search-bar'
import { ProductRow } from '@/components/product-row'
import { ProductDetailDrawerDemo } from '@/components/product-detail-drawer-demo'
import { VoiceCommandDemo } from '@/components/voice-command-demo'
import type { Product } from '@/lib/supabase/types'
import { Package, AlertCircle, RefreshCw } from 'lucide-react'
import { PDFExportButton } from '@/components/pdf-export-button'

// Mock products for demo
const MOCK_PRODUCTS: Product[] = [
  { id: '1', org_id: '', name: 'Croissant', sku: 'BKR-001', stock_actual: 45, stock_par_min: 50, category: 'Bakery', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '2', org_id: '', name: 'Pain au Chocolat', sku: 'BKR-002', stock_actual: 28, stock_par_min: 30, category: 'Bakery', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '3', org_id: '', name: 'Baguette Tradition', sku: 'BKR-003', stock_actual: 62, stock_par_min: 40, category: 'Bakery', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '4', org_id: '', name: 'Espresso Beans', sku: 'BEV-001', stock_actual: 8, stock_par_min: 20, category: 'Beverages', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '5', org_id: '', name: 'Oat Milk', sku: 'BEV-002', stock_actual: 12, stock_par_min: 15, category: 'Beverages', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '6', org_id: '', name: 'Whole Milk', sku: 'BEV-003', stock_actual: 24, stock_par_min: 20, category: 'Beverages', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '7', org_id: '', name: 'Butter (Unsalted)', sku: 'ING-001', stock_actual: 5, stock_par_min: 15, category: 'Ingredients', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '8', org_id: '', name: 'All-Purpose Flour', sku: 'ING-002', stock_actual: 18, stock_par_min: 10, category: 'Ingredients', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '9', org_id: '', name: 'Sugar (Fine)', sku: 'ING-003', stock_actual: 22, stock_par_min: 12, category: 'Ingredients', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '10', org_id: '', name: 'Napkins (Pack)', sku: 'SUP-001', stock_actual: 3, stock_par_min: 10, category: 'Supplies', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
  { id: '11', org_id: '', name: 'Paper Cups (M)', sku: 'SUP-002', stock_actual: 150, stock_par_min: 100, category: 'Supplies', photo_url: null, syrve_id: null, havi_id: null, created_at: '', updated_at: '' },
]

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

export default function DemoInventoryPage() {
  const { showLoading, showSuccess } = useIslandStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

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

  // Refresh handler
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    showLoading('Syncing with Syrve...')
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    // Simulate stock updates (randomly adjust some values)
    setProducts(prev => prev.map(p => ({
      ...p,
      stock_actual: Math.max(0, p.stock_actual + Math.floor(Math.random() * 10) - 3)
    })))
    
    showSuccess('Sync complete')
    setIsRefreshing(false)
  }, [showLoading, showSuccess])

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
  const handleProductUpdate = useCallback((productId: string, updates: Partial<Product>) => {
    setProducts(prev => prev.map(p => 
      p.id === productId ? { ...p, ...updates } : p
    ))
    // Also update selected product if it's the same one
    setSelectedProduct(prev => 
      prev && prev.id === productId ? { ...prev, ...updates } : prev
    )
  }, [])

  // Handle voice command
  const handleVoiceCommand = useCallback((
    productId: string, 
    field: 'stock_actual' | 'stock_par_min', 
    value: number
  ) => {
    setProducts(prev => prev.map(p => 
      p.id === productId ? { ...p, [field]: value } : p
    ))
  }, [])

  const categories = Object.keys(groupedProducts).sort()
  const hasResults = categories.length > 0

  return (
    <div className="min-h-full">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl">
        <div className="px-4 pt-4 pb-3">
          {/* Title Row */}
          <div className="flex items-end justify-between mb-4">
            <div>
              <p className="text-caption text-secondary">Demo Bakery</p>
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
              
              {/* Voice Command Button */}
              <VoiceCommandDemo
                products={products.map(p => ({ id: p.id, name: p.name }))}
                onCommand={handleVoiceCommand}
                disabled={isRefreshing}
              />
              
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
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search products..."
          />
          
          {/* PDF Export Action */}
          <div className="mt-3">
            <PDFExportButton 
              products={products} 
              organizationName="Demo Bakery" 
            />
          </div>
        </div>
        
        {/* Divider */}
        <div className="h-px bg-border/50" />
      </div>

      {/* Content */}
      <div className="px-4 py-4 pb-24">
        <AnimatePresence mode="wait">
          {hasResults ? (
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
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-16"
            >
              <div className="w-16 h-16 bg-primary/5 rounded-full flex items-center justify-center mb-4">
                <Package className="w-8 h-8 text-secondary" />
              </div>
              {searchQuery ? (
                <>
                  <p className="text-body text-primary font-medium">No results found</p>
                  <p className="text-caption text-secondary mt-1 text-center">
                    Try a different search term
                  </p>
                </>
              ) : (
                <>
                  <p className="text-body text-primary font-medium">No products yet</p>
                  <p className="text-caption text-secondary mt-1 text-center">
                    Tap refresh to sync with Syrve
                  </p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Product Detail Drawer */}
      <ProductDetailDrawerDemo
        product={selectedProduct}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onUpdate={handleProductUpdate}
      />
    </div>
  )
}
