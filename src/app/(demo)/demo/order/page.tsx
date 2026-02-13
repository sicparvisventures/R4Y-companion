'use client'

import { useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { useHaptics } from '@/hooks/use-haptics'
import type { Product } from '@/lib/supabase/types'
import type { SmartOrderResponse, OrderSuggestion } from '@/lib/ai/types'
import {
  ShoppingCart,
  Sparkles,
  Plus,
  Minus,
  Trash2,
  Send,
  Package,
  AlertCircle,
  CheckCircle,
  X,
} from 'lucide-react'

// Mock products
const MOCK_PRODUCTS: Product[] = [
  { id: '1', org_id: '', name: 'Croissant', sku: 'BKR-001', stock_actual: 45, stock_par_min: 50, category: 'Bakery', photo_url: null, syrve_id: null, havi_id: 'HAVI-001', created_at: '', updated_at: '' },
  { id: '4', org_id: '', name: 'Espresso Beans', sku: 'BEV-001', stock_actual: 8, stock_par_min: 20, category: 'Beverages', photo_url: null, syrve_id: null, havi_id: 'HAVI-004', created_at: '', updated_at: '' },
  { id: '5', org_id: '', name: 'Oat Milk', sku: 'BEV-002', stock_actual: 12, stock_par_min: 15, category: 'Beverages', photo_url: null, syrve_id: null, havi_id: 'HAVI-005', created_at: '', updated_at: '' },
  { id: '7', org_id: '', name: 'Butter (Unsalted)', sku: 'ING-001', stock_actual: 5, stock_par_min: 15, category: 'Ingredients', photo_url: null, syrve_id: null, havi_id: 'HAVI-007', created_at: '', updated_at: '' },
  { id: '10', org_id: '', name: 'Napkins (Pack)', sku: 'SUP-001', stock_actual: 3, stock_par_min: 10, category: 'Supplies', photo_url: null, syrve_id: null, havi_id: 'HAVI-010', created_at: '', updated_at: '' },
]

const MOCK_SUGGESTIONS: SmartOrderResponse = {
  suggestions: [
    {
      product_id: '7',
      product_name: 'Butter (Unsalted)',
      current_stock: 5,
      par_level: 15,
      suggested_quantity: 12,
      priority: 'high',
      reason: 'Critical: 67% below par level',
    },
    {
      product_id: '4',
      product_name: 'Espresso Beans',
      current_stock: 8,
      par_level: 20,
      suggested_quantity: 14,
      priority: 'high',
      reason: 'High demand item, 60% below par',
    },
    {
      product_id: '10',
      product_name: 'Napkins (Pack)',
      current_stock: 3,
      par_level: 10,
      suggested_quantity: 9,
      priority: 'medium',
      reason: '70% below par, essential supply',
    },
    {
      product_id: '1',
      product_name: 'Croissant',
      current_stock: 45,
      par_level: 50,
      suggested_quantity: 8,
      priority: 'low',
      reason: 'Slightly below par, add buffer',
    },
  ],
  summary: '4 products need restocking. 2 are high priority with critical stock levels.',
  total_items: 43,
  estimated_urgency: 'critical',
}

interface CartItem {
  productId: string
  productName: string
  haviId: string | null
  quantity: number
  currentStock: number
  parLevel: number
}

function CartItemRow({
  item,
  onUpdateQuantity,
  onRemove,
}: {
  item: CartItem
  onUpdateQuantity: (id: string, qty: number) => void
  onRemove: (id: string) => void
}) {
  const { lightTap, mediumTap } = useHaptics()

  return (
    <motion.div
      layout
      layoutId={`cart-item-${item.productId}`}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20, height: 0 }}
      className="flex items-center gap-3 py-3 border-b border-border last:border-b-0"
    >
      <div className="flex-1 min-w-0">
        <p className="text-body font-medium text-primary truncate">
          {item.productName}
        </p>
        <p className="text-caption text-secondary">
          Stock: {item.currentStock} / {item.parLevel}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            lightTap()
            onUpdateQuantity(item.productId, item.quantity - 1)
          }}
          disabled={item.quantity <= 1}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-primary/5 disabled:opacity-30 active:scale-90 transition-transform"
        >
          <Minus className="w-4 h-4 text-primary" />
        </button>
        <motion.span 
          key={item.quantity}
          initial={{ scale: 1.2 }}
          animate={{ scale: 1 }}
          className="w-8 text-center text-body font-semibold text-primary"
        >
          {item.quantity}
        </motion.span>
        <button
          onClick={() => {
            lightTap()
            onUpdateQuantity(item.productId, item.quantity + 1)
          }}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-primary/5 active:scale-90 transition-transform"
        >
          <Plus className="w-4 h-4 text-primary" />
        </button>
        <button
          onClick={() => {
            mediumTap()
            onRemove(item.productId)
          }}
          className="w-8 h-8 flex items-center justify-center rounded-full text-red-500 active:scale-90 transition-transform"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  )
}

// Floating Cart Button with morphing animation
function FloatingCartButton({
  cartTotal,
  onClick,
  layoutId,
}: {
  cartTotal: number
  onClick: () => void
  layoutId: string
}) {
  const { mediumTap } = useHaptics()

  return (
    <motion.button
      layoutId={layoutId}
      onClick={() => {
        mediumTap()
        onClick()
      }}
      className="relative p-3 bg-accent rounded-full shadow-elevated active:scale-95 transition-transform"
      whileTap={{ scale: 0.9 }}
    >
      <ShoppingCart className="w-5 h-5 text-white" />
      <motion.span 
        key={cartTotal}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center"
      >
        {cartTotal}
      </motion.span>
    </motion.button>
  )
}

// Product Suggestion Card with layoutId for morphing
function SuggestionCard({
  suggestion,
  inCart,
  onAdd,
  index,
}: {
  suggestion: OrderSuggestion
  inCart: boolean
  onAdd: () => void
  index: number
}) {
  const { lightTap, success: hapticSuccess } = useHaptics()

  return (
    <motion.div
      layoutId={`product-${suggestion.product_id}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="flex items-center gap-3 p-4 bg-surface border-b border-border last:border-b-0"
    >
      <motion.div 
        layoutId={`product-indicator-${suggestion.product_id}`}
        className={`w-2 h-2 rounded-full flex-shrink-0 ${
          suggestion.priority === 'high'
            ? 'bg-red-500'
            : suggestion.priority === 'medium'
            ? 'bg-amber-500'
            : 'bg-green-500'
        }`} 
      />
      <div className="flex-1 min-w-0">
        <motion.p 
          layoutId={`product-name-${suggestion.product_id}`}
          className="text-body font-medium text-primary truncate"
        >
          {suggestion.product_name}
        </motion.p>
        <p className="text-caption text-secondary">
          {suggestion.reason}
        </p>
      </div>
      <motion.div 
        layoutId={`product-qty-${suggestion.product_id}`}
        className="text-right"
      >
        <p className="text-body font-semibold text-primary">
          +{suggestion.suggested_quantity}
        </p>
      </motion.div>
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={() => {
          if (!inCart) {
            hapticSuccess()
          } else {
            lightTap()
          }
          onAdd()
        }}
        disabled={inCart}
        className={`p-2 rounded-full transition-colors ${
          inCart
            ? 'bg-green-100 text-green-600'
            : 'bg-accent/10 text-accent'
        }`}
      >
        {inCart ? (
          <CheckCircle className="w-5 h-5" />
        ) : (
          <Plus className="w-5 h-5" />
        )}
      </motion.button>
    </motion.div>
  )
}

export default function DemoOrderPage() {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const { success: hapticSuccess, error: hapticError, heavyTap } = useHaptics()
  const [cart, setCart] = useState<CartItem[]>([])
  const [suggestions, setSuggestions] = useState<SmartOrderResponse | null>(null)
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [orderComplete, setOrderComplete] = useState(false)
  const [confirmationNumber, setConfirmationNumber] = useState<string | null>(null)

  const lowStockProducts = MOCK_PRODUCTS.filter(p => p.stock_actual < p.stock_par_min)

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0)
  }, [cart])

  const fetchSuggestions = useCallback(async () => {
    setLoadingSuggestions(true)
    showLoading('Getting smart suggestions...')

    await new Promise(resolve => setTimeout(resolve, 1500))
    setSuggestions(MOCK_SUGGESTIONS)
    showSuccess('Suggestions ready')
    setLoadingSuggestions(false)
  }, [showLoading, showSuccess])

  const addSuggestionToCart = (suggestion: OrderSuggestion) => {
    const product = MOCK_PRODUCTS.find(p => p.id === suggestion.product_id)
    
    hapticSuccess()
    
    setCart(prev => {
      const existing = prev.find(item => item.productId === suggestion.product_id)
      if (existing) {
        return prev.map(item =>
          item.productId === suggestion.product_id
            ? { ...item, quantity: item.quantity + suggestion.suggested_quantity }
            : item
        )
      }
      return [
        ...prev,
        {
          productId: suggestion.product_id,
          productName: suggestion.product_name,
          haviId: product?.havi_id || null,
          quantity: suggestion.suggested_quantity,
          currentStock: suggestion.current_stock,
          parLevel: suggestion.par_level,
        },
      ]
    })
  }

  const addAllSuggestions = () => {
    if (!suggestions) return
    hapticSuccess()
    suggestions.suggestions.forEach(addSuggestionToCart)
    showSuccess(`Added ${suggestions.suggestions.length} items`)
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return
    setCart(prev =>
      prev.map(item =>
        item.productId === productId ? { ...item, quantity } : item
      )
    )
  }

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.productId !== productId))
  }

  const submitOrder = async () => {
    if (cart.length === 0) return

    setSubmitting(true)
    showLoading('Sending order to HAVI...')
    heavyTap()

    await new Promise(resolve => setTimeout(resolve, 2000))

    const confirmation = `HAVI-${Date.now().toString(36).toUpperCase()}`
    setConfirmationNumber(confirmation)
    setOrderComplete(true)
    setShowCheckout(false)
    setCart([])
    
    hapticSuccess()
    showSuccess('Order Sent')
    setSubmitting(false)
  }

  const resetOrder = () => {
    setOrderComplete(false)
    setConfirmationNumber(null)
    setSuggestions(null)
  }

  return (
    <LayoutGroup>
      <div className="min-h-full pb-24">
        {/* Header */}
        <div className="px-4 pt-4 pb-6">
          <div className="flex items-end justify-between mb-2">
            <div>
              <p className="text-caption text-secondary">Demo Bakery</p>
              <h1 className="text-h1 text-primary">Order</h1>
            </div>
            <AnimatePresence>
              {cart.length > 0 && !showCheckout && (
                <FloatingCartButton
                  cartTotal={cartTotal}
                  onClick={() => setShowCheckout(true)}
                  layoutId="checkout-container"
                />
              )}
            </AnimatePresence>
          </div>
          <p className="text-body text-secondary">
            {lowStockProducts.length} products below par level
          </p>
        </div>

        {/* Content */}
        <div className="px-4 space-y-6">
          {/* Order Complete State */}
          {orderComplete && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-green-50 border border-green-200 rounded-large p-6 text-center"
            >
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.2 }}
                className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4"
              >
                <CheckCircle className="w-8 h-8 text-green-600" />
              </motion.div>
              <h2 className="text-h1 text-green-800 mb-2">Order Sent</h2>
              <p className="text-body text-green-700 mb-1">
                Confirmation: {confirmationNumber}
              </p>
              <p className="text-caption text-green-600 mb-6">
                Expected delivery: Tomorrow morning
              </p>
              <button
                onClick={resetOrder}
                className="px-6 py-2.5 bg-green-600 text-white rounded-standard font-medium active:scale-95 transition-transform"
              >
                Create New Order
              </button>
            </motion.div>
          )}

          {/* Smart Order Section */}
          {!orderComplete && (
            <>
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-accent" />
                    <h2 className="text-caption text-secondary uppercase tracking-wide font-medium">
                      Smart Order
                    </h2>
                  </div>
                  {suggestions && (
                    <button
                      onClick={addAllSuggestions}
                      className="text-accent text-caption font-medium active:opacity-70"
                    >
                      Add All
                    </button>
                  )}
                </div>

                {!suggestions ? (
                  <button
                    onClick={fetchSuggestions}
                    disabled={loadingSuggestions}
                    className="w-full bg-gradient-to-r from-accent/10 to-accent/5 border border-accent/20 rounded-large p-4 text-left active:scale-[0.98] transition-transform"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-accent/20 rounded-full flex items-center justify-center">
                        {loadingSuggestions ? (
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                          >
                            <Sparkles className="w-5 h-5 text-accent" />
                          </motion.div>
                        ) : (
                          <Sparkles className="w-5 h-5 text-accent" />
                        )}
                      </div>
                      <div>
                        <p className="text-body font-medium text-primary">
                          {loadingSuggestions ? 'Analyzing inventory...' : 'Get AI Suggestions'}
                        </p>
                        <p className="text-caption text-secondary">
                          Let AI optimize your order based on stock levels
                        </p>
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`px-4 py-3 rounded-large ${
                        suggestions.estimated_urgency === 'critical'
                          ? 'bg-red-50 border border-red-200'
                          : 'bg-amber-50 border border-amber-200'
                      }`}
                    >
                      <p className="text-caption font-medium">
                        {suggestions.summary}
                      </p>
                    </motion.div>

                    <div className="bg-surface rounded-large border border-border overflow-hidden">
                      {suggestions.suggestions.map((suggestion, index) => {
                        const inCart = cart.some(item => item.productId === suggestion.product_id)
                        
                        return (
                          <SuggestionCard
                            key={suggestion.product_id}
                            suggestion={suggestion}
                            inCart={inCart}
                            onAdd={() => addSuggestionToCart(suggestion)}
                            index={index}
                          />
                        )
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Low Stock Products */}
              {lowStockProducts.length > 0 && !suggestions && (
                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <AlertCircle className="w-4 h-4 text-accent" />
                    <h2 className="text-caption text-secondary uppercase tracking-wide font-medium">
                      Low Stock ({lowStockProducts.length})
                    </h2>
                  </div>
                  <div className="bg-surface rounded-large border border-border overflow-hidden">
                    {lowStockProducts.map((product, index) => {
                      const inCart = cart.some(item => item.productId === product.id)
                      const deficit = product.stock_par_min - product.stock_actual
                      
                      return (
                        <motion.div
                          key={product.id}
                          layoutId={`low-stock-${product.id}`}
                          className={`flex items-center gap-3 p-4 ${
                            index !== lowStockProducts.length - 1 ? 'border-b border-border' : ''
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-body font-medium text-primary truncate">
                              {product.name}
                            </p>
                            <p className="text-caption text-secondary">
                              {product.stock_actual} / {product.stock_par_min}
                            </p>
                          </div>
                          <span className="text-caption text-accent font-medium">
                            -{deficit}
                          </span>
                          <motion.button
                            whileTap={{ scale: 0.85 }}
                            onClick={() => {
                              hapticSuccess()
                              setCart(prev => [
                                ...prev.filter(item => item.productId !== product.id),
                                {
                                  productId: product.id,
                                  productName: product.name,
                                  haviId: product.havi_id,
                                  quantity: Math.ceil(deficit * 1.15),
                                  currentStock: product.stock_actual,
                                  parLevel: product.stock_par_min,
                                },
                              ])
                            }}
                            disabled={inCart}
                            className={`p-2 rounded-full transition-colors ${
                              inCart
                                ? 'bg-green-100 text-green-600'
                                : 'bg-primary/5 text-primary'
                            }`}
                          >
                            {inCart ? (
                              <CheckCircle className="w-5 h-5" />
                            ) : (
                              <Plus className="w-5 h-5" />
                            )}
                          </motion.button>
                        </motion.div>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Checkout Sheet - Morphs from cart button */}
        <AnimatePresence>
          {showCheckout && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/40 z-50"
                onClick={() => setShowCheckout(false)}
              />
              <motion.div
                layoutId="checkout-container"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 350 }}
                className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-[24px] z-50 max-h-[85vh] flex flex-col"
                style={{
                  paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                }}
              >
                {/* Drag Handle */}
                <div className="flex justify-center pt-3 pb-1">
                  <div className="w-10 h-1 bg-primary/20 rounded-full" />
                </div>

                {/* Header */}
                <div className="flex items-center justify-between px-4 pb-3 border-b border-border">
                  <div className="flex items-center gap-3">
                    <motion.div 
                      initial={{ scale: 0.8 }}
                      animate={{ scale: 1 }}
                      className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center"
                    >
                      <ShoppingCart className="w-5 h-5 text-accent" />
                    </motion.div>
                    <div>
                      <h2 className="text-h2 text-primary font-semibold">Review Order</h2>
                      <p className="text-caption text-secondary">{cart.length} items</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowCheckout(false)}
                    className="p-2 -mr-2 text-secondary active:scale-90 transition-transform"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                {/* Cart Items */}
                <div className="flex-1 overflow-y-auto px-4 py-2 scroll-momentum">
                  <AnimatePresence mode="popLayout">
                    {cart.map(item => (
                      <CartItemRow
                        key={item.productId}
                        item={item}
                        onUpdateQuantity={updateQuantity}
                        onRemove={removeFromCart}
                      />
                    ))}
                  </AnimatePresence>
                  
                  {cart.length === 0 && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="py-12 text-center"
                    >
                      <Package className="w-12 h-12 text-secondary/30 mx-auto mb-3" />
                      <p className="text-body text-secondary">Cart is empty</p>
                    </motion.div>
                  )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-border bg-surface">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-body text-secondary">Total Items</span>
                    <motion.span 
                      key={cartTotal}
                      initial={{ scale: 1.2 }}
                      animate={{ scale: 1 }}
                      className="text-h1 text-primary"
                    >
                      {cartTotal}
                    </motion.span>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={submitOrder}
                    disabled={submitting || cart.length === 0}
                    className="w-full bg-accent text-white rounded-standard py-3.5 font-medium flex items-center justify-center gap-2 disabled:opacity-50 shadow-elevated"
                  >
                    {submitting ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        >
                          <Send className="w-5 h-5" />
                        </motion.div>
                        <span>Sending to HAVI...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        <span>Send Order</span>
                      </>
                    )}
                  </motion.button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  )
}
