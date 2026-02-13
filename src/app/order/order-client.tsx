'use client'

import { useState, useMemo, useCallback, forwardRef } from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { useHaptics } from '@/hooks/use-haptics'
import { getSmartOrderSuggestions } from '@/app/actions/ai'
import type { Organization, Product } from '@/lib/supabase/types'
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
  ChevronRight,
  ChevronUp,
} from 'lucide-react'

interface OrderClientProps {
  organization: Organization
  products: Product[]
  lowStockProducts: Product[]
}

interface CartItem {
  productId: string
  productName: string
  haviId: string | null
  quantity: number
  currentStock: number
  parLevel: number
}

interface CartItemRowProps {
  item: CartItem
  onUpdateQuantity: (id: string, qty: number) => void
  onRemove: (id: string) => void
}

// Using forwardRef to avoid React warning with AnimatePresence popLayout
const CartItemRow = forwardRef<HTMLDivElement, CartItemRowProps>(function CartItemRow(
  { item, onUpdateQuantity, onRemove },
  ref
) {
  const { lightTap, mediumTap } = useHaptics()

  return (
    <motion.div
      ref={ref}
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
})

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

export function OrderClient({
  organization,
  products,
  lowStockProducts,
}: OrderClientProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const { success: hapticSuccess, error: hapticError, heavyTap } = useHaptics()
  const [cart, setCart] = useState<CartItem[]>([])
  const [suggestions, setSuggestions] = useState<SmartOrderResponse | null>(null)
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [orderComplete, setOrderComplete] = useState(false)
  const [confirmationNumber, setConfirmationNumber] = useState<string | null>(null)
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)

  // Calculate totals
  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0)
  }, [cart])

  // Get AI suggestions
  const fetchSuggestions = useCallback(async () => {
    setLoadingSuggestions(true)
    showLoading('Getting smart suggestions...')

    try {
      const result = await getSmartOrderSuggestions()
      
      if (result.success && result.data) {
        setSuggestions(result.data)
        showSuccess('Suggestions ready')
      } else {
        throw new Error(result.error || 'Failed to get suggestions')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to get suggestions'
      showError(message)
    } finally {
      setLoadingSuggestions(false)
    }
  }, [showLoading, showSuccess, showError])

  // Add suggestion to cart with haptic feedback
  const addSuggestionToCart = (suggestion: OrderSuggestion) => {
    const product = products.find(p => p.id === suggestion.product_id)
    
    // Trigger haptic feedback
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

  // Add all suggestions to cart
  const addAllSuggestions = () => {
    if (!suggestions) return
    
    hapticSuccess()
    suggestions.suggestions.forEach(suggestion => {
      addSuggestionToCart(suggestion)
    })
    
    showSuccess(`Added ${suggestions.suggestions.length} items`)
  }

  // Update cart quantity
  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return
    setCart(prev =>
      prev.map(item =>
        item.productId === productId ? { ...item, quantity } : item
      )
    )
  }

  // Remove from cart
  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.productId !== productId))
  }

  // Submit order with haptic feedback
  const submitOrder = async () => {
    if (cart.length === 0) return

    setSubmitting(true)
    showLoading('Sending order to HAVI...')
    heavyTap()

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000))

      // Generate mock confirmation
      const confirmation = `HAVI-${Date.now().toString(36).toUpperCase()}`
      setConfirmationNumber(confirmation)
      setOrderComplete(true)
      setShowCheckout(false)
      setCart([])
      
      // Success haptic feedback
      hapticSuccess()
      showSuccess('Order Sent')
    } catch (error) {
      hapticError()
      showError('Order failed')
    } finally {
      setSubmitting(false)
    }
  }

  // Reset order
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
              <p className="text-caption text-secondary">{organization.name}</p>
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
                    {/* Summary */}
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`px-4 py-3 rounded-large ${
                        suggestions.estimated_urgency === 'critical'
                          ? 'bg-red-50 border border-red-200'
                          : suggestions.estimated_urgency === 'moderate'
                          ? 'bg-amber-50 border border-amber-200'
                          : 'bg-green-50 border border-green-200'
                      }`}
                    >
                      <p className="text-caption font-medium">
                        {suggestions.summary}
                      </p>
                    </motion.div>

                    {/* Suggestions List */}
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
                    {lowStockProducts.slice(0, 5).map((product, index) => {
                      const inCart = cart.some(item => item.productId === product.id)
                      const deficit = product.stock_par_min - product.stock_actual
                      
                      return (
                        <motion.div
                          key={product.id}
                          layoutId={`low-stock-${product.id}`}
                          className={`flex items-center gap-3 p-4 ${
                            index !== Math.min(lowStockProducts.length, 5) - 1 ? 'border-b border-border' : ''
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

              {/* Empty State */}
              {lowStockProducts.length === 0 && !suggestions && (
                <div className="flex flex-col items-center justify-center py-16">
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mb-4"
                  >
                    <Package className="w-8 h-8 text-green-500" />
                  </motion.div>
                  <p className="text-body text-primary font-medium">All stocked up</p>
                  <p className="text-caption text-secondary mt-1 text-center">
                    All products are at or above par levels
                  </p>
                </div>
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
