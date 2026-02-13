'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { useIslandStore } from '@/store/island-store'
import { useGeolocation } from '@/hooks/use-geolocation'
import { fetchProactiveInsights, acceptRecommendations } from '@/app/actions/proactive'
import type { ProactiveInsightsResponse, OrderRecommendation } from '@/lib/ai/proactive'
import {
  Brain,
  AlertTriangle,
  TrendingUp,
  Calendar,
  ShoppingCart,
  CheckCircle,
  RefreshCw,
  ChevronRight,
  Sparkles,
  Clock,
  Package,
  MapPin,
  Zap,
  Navigation,
} from 'lucide-react'

interface ProactiveInsightsProps {
  onCartUpdated?: () => void
}

// Priority badge component
function PriorityBadge({ priority }: { priority: OrderRecommendation['priority'] }) {
  const config = {
    critical: { bg: 'bg-error/10', text: 'text-error', label: 'Kritiek' },
    high: { bg: 'bg-warning/10', text: 'text-warning', label: 'Hoog' },
    medium: { bg: 'bg-accent/10', text: 'text-accent', label: 'Medium' },
    low: { bg: 'bg-secondary/10', text: 'text-secondary', label: 'Laag' },
  }

  const { bg, text, label } = config[priority]

  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${bg} ${text}`}>
      {label}
    </span>
  )
}

// Urgency indicator
function UrgencyIndicator({ level }: { level: ProactiveInsightsResponse['urgencyLevel'] }) {
  const config = {
    critical: { color: 'bg-error', pulse: true, label: 'Kritieke actie vereist' },
    high: { color: 'bg-warning', pulse: true, label: 'Hoge prioriteit' },
    moderate: { color: 'bg-accent', pulse: false, label: 'Matige prioriteit' },
    low: { color: 'bg-success', pulse: false, label: 'Alles onder controle' },
  }

  const { color, pulse, label } = config[level]

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <div className={`w-3 h-3 rounded-full ${color}`} />
        {pulse && (
          <div className={`absolute inset-0 w-3 h-3 rounded-full ${color} animate-ping opacity-75`} />
        )}
      </div>
      <span className="text-caption text-secondary">{label}</span>
    </div>
  )
}

// Recommendation card
function RecommendationCard({ 
  recommendation, 
  selected,
  onToggle 
}: { 
  recommendation: OrderRecommendation
  selected: boolean
  onToggle: () => void
}) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onToggle}
      className={`w-full text-left p-4 rounded-card border transition-all ${
        selected 
          ? 'bg-accent/5 border-accent' 
          : 'bg-surface border-border hover:border-accent/50'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="text-body font-medium text-primary truncate">
              {recommendation.productName}
            </h4>
            <PriorityBadge priority={recommendation.priority} />
          </div>
          {recommendation.sku && (
            <p className="text-caption text-secondary">{recommendation.sku}</p>
          )}
        </div>
        
        {/* Selection checkbox */}
        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
          selected 
            ? 'bg-accent border-accent' 
            : 'border-border'
        }`}>
          {selected && <CheckCircle className="w-4 h-4 text-white" />}
        </div>
      </div>

      {/* Stock info */}
      <div className="flex items-center gap-4 mb-3 text-caption">
        <div className="flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-secondary" />
          <span className="text-secondary">Voorraad:</span>
          <span className={recommendation.currentStock < recommendation.parLevel ? 'text-error font-medium' : 'text-primary'}>
            {recommendation.currentStock}
          </span>
          <span className="text-secondary">/ {recommendation.parLevel}</span>
        </div>
        
        {recommendation.daysUntilStockout !== null && (
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-secondary" />
            <span className={recommendation.daysUntilStockout <= 2 ? 'text-error font-medium' : 'text-secondary'}>
              {recommendation.daysUntilStockout}d tot stockout
            </span>
          </div>
        )}
      </div>

      {/* Reason */}
      <p className="text-caption text-secondary mb-3">
        {recommendation.reason}
      </p>

      {/* Suggested quantity */}
      <div className="flex items-center justify-between pt-3 border-t border-border">
        <span className="text-caption text-secondary">Aanbevolen bestelling</span>
        <span className="text-body font-semibold text-accent">
          +{recommendation.suggestedQuantity} stuks
        </span>
      </div>
    </motion.button>
  )
}

// Event card
function EventCard({ event }: { event: { name: string; date: string; type: string; expected_impact: string; description: string } }) {
  const impactColors = {
    high: 'bg-error/10 text-error',
    medium: 'bg-warning/10 text-warning',
    low: 'bg-success/10 text-success',
  }

  return (
    <div className="flex items-start gap-3 p-3 bg-surface/50 rounded-standard">
      <div className="w-8 h-8 bg-accent/10 rounded-full flex items-center justify-center flex-shrink-0">
        <Calendar className="w-4 h-4 text-accent" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h5 className="text-body font-medium text-primary truncate">{event.name}</h5>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${impactColors[event.expected_impact as keyof typeof impactColors] || impactColors.low}`}>
            {event.expected_impact}
          </span>
        </div>
        <p className="text-caption text-secondary">{event.date}</p>
      </div>
    </div>
  )
}

export function ProactiveInsights({ onCartUpdated }: ProactiveInsightsProps) {
  const router = useRouter()
  const { showLoading, showSuccess, showError } = useIslandStore()
  const { city: detectedCity, loading: locationLoading, error: locationError, refresh: refreshLocation } = useGeolocation()
  
  const [insights, setInsights] = useState<ProactiveInsightsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)

  // Use detected city or fallback
  const location = detectedCity || 'Antwerpen'

  // Fetch insights
  const fetchInsightsData = useCallback(async () => {
    setLoading(true)
    setError(null)
    showLoading(`Analyzing inventory for ${location}...`)

    try {
      const result = await fetchProactiveInsights(location)
      
      if (result.success && result.data) {
        setInsights(result.data)
        // Auto-select critical and high priority items
        const autoSelect = new Set(
          result.data.recommendations
            .filter(r => r.priority === 'critical' || r.priority === 'high')
            .map(r => r.productId)
        )
        setSelectedIds(autoSelect)
        showSuccess('Analysis complete')
      } else {
        // No fallback to mock data - show the actual error
        setError(result.error || 'Failed to analyze inventory')
        showError(result.error || 'Analysis failed')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze'
      setError(message)
      showError(message)
    } finally {
      setLoading(false)
    }
  }, [location, showLoading, showSuccess, showError])

  // Accept recommendations
  const handleAcceptRecommendations = useCallback(async () => {
    if (!insights || selectedIds.size === 0) return

    setAccepting(true)
    showLoading('Adding to cart...')

    const selectedRecommendations = insights.recommendations.filter(r => selectedIds.has(r.productId))

    try {
      const result = await acceptRecommendations(
        selectedRecommendations.map(r => ({
          productId: r.productId,
          productName: r.productName,
          sku: r.sku,
          suggestedQuantity: r.suggestedQuantity,
        }))
      )

      if (result.success) {
        showSuccess(`${selectedRecommendations.length} items added to cart`)
        onCartUpdated?.()
        // Navigate to order page
        router.push('/order')
      } else {
        throw new Error(result.error)
      }
    } catch (err) {
      showError('Failed to add to cart')
    } finally {
      setAccepting(false)
    }
  }, [insights, selectedIds, showLoading, showSuccess, showError, onCartUpdated, router])

  // Toggle selection
  const toggleSelection = useCallback((productId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
      } else {
        next.add(productId)
      }
      return next
    })
  }, [])

  // Select all
  const selectAll = useCallback(() => {
    if (!insights) return
    setSelectedIds(new Set(insights.recommendations.map(r => r.productId)))
  }, [insights])

  // Auto-fetch when location is available
  useEffect(() => {
    if (!locationLoading && location) {
      fetchInsightsData()
    }
  }, [locationLoading, location])

  // Calculate totals
  const selectedRecommendations = insights?.recommendations.filter(r => selectedIds.has(r.productId)) || []
  const totalItems = selectedRecommendations.reduce((sum, r) => sum + r.suggestedQuantity, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-accent to-accent/60 rounded-card flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-body font-semibold text-primary">Proactive Insights</h2>
            <div className="flex items-center gap-1.5 text-caption text-secondary">
              {locationLoading ? (
                <span>Detecting location...</span>
              ) : (
                <>
                  <Navigation className="w-3 h-3" />
                  <span>{location}</span>
                  {locationError && (
                    <button 
                      onClick={refreshLocation}
                      className="text-accent ml-1 underline"
                    >
                      retry
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        
        <button
          onClick={fetchInsightsData}
          disabled={loading || locationLoading}
          className="p-2 rounded-full bg-primary/5 active:bg-primary/10 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-5 h-5 text-primary ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Loading state */}
      {loading && !insights && (
        <div className="flex flex-col items-center justify-center py-12">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
            className="w-12 h-12 bg-accent/10 rounded-full flex items-center justify-center mb-4"
          >
            <Brain className="w-6 h-6 text-accent" />
          </motion.div>
          <p className="text-body text-primary font-medium">Analyzing inventory...</p>
          <p className="text-caption text-secondary mt-1">
            Combining stock levels, sales data & local events
          </p>
        </div>
      )}

      {/* Error state */}
      {error && !insights && !loading && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-12 h-12 bg-error/10 rounded-full flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6 text-error" />
          </div>
          <p className="text-body text-primary font-medium">Analysis unavailable</p>
          <p className="text-caption text-secondary mt-1 text-center max-w-xs">{error}</p>
          <button
            onClick={fetchInsightsData}
            className="mt-4 px-4 py-2 bg-primary text-white rounded-standard text-sm font-medium"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Insights content */}
      <AnimatePresence mode="wait">
        {insights && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
          >
            {/* Urgency & Summary */}
            <div className="bg-surface rounded-card border border-border p-4">
              <div className="flex items-start justify-between mb-3">
                <UrgencyIndicator level={insights.urgencyLevel} />
                <div className="text-right">
                  <p className="text-caption text-secondary">Products at risk</p>
                  <p className="text-h1 text-primary">{insights.analysisMetadata.productsAtRisk}</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 pt-3 border-t border-border">
                <Sparkles className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                <p className="text-body text-secondary">{insights.summary}</p>
              </div>
            </div>

            {/* Event Context */}
            {insights.eventContext.hasUpcomingEvents && (
              <div className="bg-gradient-to-br from-accent/5 to-accent/10 rounded-card border border-accent/20 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <MapPin className="w-5 h-5 text-accent" />
                  <h3 className="text-body font-medium text-primary">Local Events</h3>
                  {insights.eventContext.parAdjustmentPercent > 0 && (
                    <span className="px-2 py-0.5 bg-accent/20 text-accent text-xs font-semibold rounded-full">
                      +{insights.eventContext.parAdjustmentPercent}% recommended
                    </span>
                  )}
                </div>
                
                <p className="text-caption text-secondary mb-3">
                  {insights.eventContext.eventSummary}
                </p>

                <div className="space-y-2">
                  {insights.eventContext.events.slice(0, 3).map((event, i) => (
                    <EventCard key={i} event={event} />
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {insights.recommendations.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-secondary" />
                    <h3 className="text-caption text-secondary uppercase tracking-wide font-medium">
                      Order Recommendations
                    </h3>
                  </div>
                  <button
                    onClick={selectAll}
                    className="text-caption text-accent font-medium"
                  >
                    Select all
                  </button>
                </div>

                <div className="space-y-3">
                  {insights.recommendations.map((rec, index) => (
                    <motion.div
                      key={rec.productId}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <RecommendationCard
                        recommendation={rec}
                        selected={selectedIds.has(rec.productId)}
                        onToggle={() => toggleSelection(rec.productId)}
                      />
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {/* Accept Button */}
            {insights.recommendations.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="sticky bottom-24 z-10"
              >
                <button
                  onClick={handleAcceptRecommendations}
                  disabled={accepting || selectedIds.size === 0}
                  className="w-full flex items-center justify-center gap-3 py-4 bg-accent text-white rounded-card text-body font-semibold shadow-elevated disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  {accepting ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <ShoppingCart className="w-5 h-5" />
                  )}
                  <span>
                    {accepting 
                      ? 'Adding to cart...' 
                      : `Accept Advice (${selectedIds.size} items, ${totalItems} units)`
                    }
                  </span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              </motion.div>
            )}

            {/* No recommendations */}
            {insights.recommendations.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle className="w-6 h-6 text-success" />
                </div>
                <p className="text-body text-primary font-medium">All good!</p>
                <p className="text-caption text-secondary mt-1 text-center">
                  No urgent orders needed at this time.
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
