'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { getInventoryInsights, applyParLevelSuggestion } from '@/app/actions/ai'
import { ProactiveInsights } from '@/components/proactive-insights'
import type { Organization, Product } from '@/lib/supabase/types'
import type { InsightsResponse, ProductInsight } from '@/lib/ai/types'
import { 
  Brain, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  AlertCircle,
  CheckCircle,
  Sparkles,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Lightbulb,
  Package,
  ArrowRight
} from 'lucide-react'
import Link from 'next/link'

interface InsightsClientProps {
  organization: Organization
  products: Product[]
}

function HealthScoreRing({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 45
  const strokeDashoffset = circumference - (score / 100) * circumference
  
  const getScoreColor = (s: number) => {
    if (s >= 80) return '#22C55E' // green
    if (s >= 60) return '#FF7F50' // coral/orange
    return '#EF4444' // red
  }

  return (
    <div className="relative w-32 h-32">
      <svg className="w-full h-full transform -rotate-90">
        {/* Background circle */}
        <circle
          cx="64"
          cy="64"
          r="45"
          fill="none"
          stroke="#E5E5EA"
          strokeWidth="8"
        />
        {/* Progress circle */}
        <motion.circle
          cx="64"
          cy="64"
          r="45"
          fill="none"
          stroke={getScoreColor(score)}
          strokeWidth="8"
          strokeLinecap="round"
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1, ease: 'easeOut' }}
          style={{
            strokeDasharray: circumference,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          className="text-3xl font-bold text-primary"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
        >
          {score}
        </motion.span>
        <span className="text-caption text-secondary">Health</span>
      </div>
    </div>
  )
}

function TrendIcon({ trend }: { trend: 'increasing' | 'stable' | 'decreasing' }) {
  switch (trend) {
    case 'increasing':
      return <ArrowUpRight className="w-4 h-4 text-green-500" />
    case 'decreasing':
      return <ArrowDownRight className="w-4 h-4 text-red-500" />
    default:
      return <Minus className="w-4 h-4 text-secondary" />
  }
}

function InsightCard({ 
  insight, 
  onApply 
}: { 
  insight: ProductInsight
  onApply: (productId: string, newPar: number) => void 
}) {
  const [applying, setApplying] = useState(false)
  const parChange = insight.suggested_par - insight.current_par
  const isIncrease = parChange > 0

  const handleApply = async () => {
    setApplying(true)
    await onApply(insight.product_id, insight.suggested_par)
    setApplying(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-surface rounded-large border border-border p-4 shadow-card"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-body font-medium text-primary">
              {insight.product_name}
            </h3>
            <TrendIcon trend={insight.trend} />
          </div>
          <p className="text-caption text-secondary mt-0.5">
            {insight.confidence}% confidence
          </p>
        </div>
        
        {/* Par Level Change */}
        <div className={`px-3 py-1.5 rounded-full text-sm font-semibold ${
          isIncrease 
            ? 'bg-green-50 text-green-700' 
            : 'bg-amber-50 text-amber-700'
        }`}>
          {insight.current_par} {isIncrease ? '+' : ''}{parChange}
        </div>
      </div>

      <p className="text-caption text-secondary mb-4">
        {insight.reasoning}
      </p>

      <button
        onClick={handleApply}
        disabled={applying}
        className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary/5 hover:bg-primary/10 rounded-standard text-sm font-medium text-primary transition-colors disabled:opacity-50"
      >
        {applying ? (
          <RefreshCw className="w-4 h-4 animate-spin" />
        ) : (
          <CheckCircle className="w-4 h-4" />
        )}
        <span>{applying ? 'Applying...' : `Set par to ${insight.suggested_par}`}</span>
      </button>
    </motion.div>
  )
}

export function InsightsClient({ organization, products }: InsightsClientProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [insights, setInsights] = useState<InsightsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasProducts = products.length > 0

  const fetchInsights = async () => {
    if (!hasProducts) {
      setError('Add products to your inventory first to get AI insights.')
      return
    }

    setLoading(true)
    setError(null)
    showLoading('Analyzing inventory...')

    try {
      const result = await getInventoryInsights()
      
      if (result.success && result.data) {
        setInsights(result.data)
        showSuccess('Analysis complete')
      } else {
        throw new Error(result.error || 'Failed to get insights')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze inventory'
      setError(message)
      showError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleApplyParLevel = async (productId: string, newPar: number) => {
    showLoading('Updating par level...')
    
    try {
      const result = await applyParLevelSuggestion(productId, newPar)
      if (result.success) {
        showSuccess('Par level updated')
        // Update local state
        setInsights(prev => {
          if (!prev) return prev
          return {
            ...prev,
            insights: prev.insights.filter(i => i.product_id !== productId),
          }
        })
      } else {
        throw new Error(result.error)
      }
    } catch (err) {
      showError('Failed to update')
    }
  }

  // Auto-fetch on mount if we have products
  useEffect(() => {
    if (hasProducts) {
      fetchInsights()
    }
  }, [hasProducts])

  const lowStockCount = products.filter(p => p.stock_actual < p.stock_par_min).length

  // Empty state - no products
  if (!hasProducts) {
    return (
      <div className="min-h-full pb-24">
        {/* Header */}
        <div className="px-4 pt-4 pb-6">
          <div className="flex items-end justify-between mb-2">
            <div>
              <p className="text-caption text-secondary">{organization.name}</p>
              <h1 className="text-h1 text-primary">Insights</h1>
            </div>
          </div>
          <p className="text-body text-secondary">
            AI-powered inventory analysis
          </p>
        </div>

        {/* Empty State */}
        <div className="px-4">
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-20 h-20 bg-accent/10 rounded-full flex items-center justify-center mb-6">
              <Brain className="w-10 h-10 text-accent" />
            </div>
            
            <h2 className="text-h1 text-primary mb-2">No products to analyze</h2>
            <p className="text-body text-secondary text-center max-w-xs mb-8">
              Add products to your inventory first to unlock AI-powered insights and recommendations.
            </p>

            <Link
              href="/"
              className="flex items-center gap-2 px-6 py-3 bg-accent text-white rounded-card text-body font-semibold active:scale-[0.98] transition-transform"
            >
              <Package className="w-5 h-5" />
              <span>Go to Inventory</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-full pb-24">
      {/* Header */}
      <div className="px-4 pt-4 pb-6">
        <div className="flex items-end justify-between mb-2">
          <div>
            <p className="text-caption text-secondary">{organization.name}</p>
            <h1 className="text-h1 text-primary">Insights</h1>
          </div>
          <button
            onClick={fetchInsights}
            disabled={loading}
            className="p-2 rounded-full bg-primary/5 active:bg-primary/10 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 text-primary ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <p className="text-body text-secondary">
          AI-powered inventory analysis
        </p>
      </div>

      {/* Content */}
      <div className="px-4 space-y-6">
        {/* Proactive Insights - AI Ordering Recommendations with auto-location */}
        <ProactiveInsights 
          onCartUpdated={fetchInsights}
        />

        {/* Divider */}
        <div className="h-px bg-border" />

        {/* Health Score Card */}
        <AnimatePresence mode="wait">
          {insights && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-surface rounded-large border border-border p-6 shadow-card"
            >
              <div className="flex items-center gap-6">
                <HealthScoreRing score={insights.health_score} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Brain className="w-5 h-5 text-accent" />
                    <h2 className="text-body font-semibold text-primary">
                      Inventory Health
                    </h2>
                  </div>
                  <div className="flex gap-4 text-caption">
                    <div>
                      <span className="text-primary font-medium">{products.length}</span>
                      <span className="text-secondary ml-1">products</span>
                    </div>
                    <div>
                      <span className="text-accent font-medium">{lowStockCount}</span>
                      <span className="text-secondary ml-1">low stock</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI Summary */}
        <AnimatePresence mode="wait">
          {insights && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-accent/5 to-accent/10 rounded-large border border-accent/20 p-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-accent/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-4 h-4 text-accent" />
                </div>
                <div>
                  <h3 className="text-body font-medium text-primary mb-1">AI Analysis</h3>
                  <p className="text-caption text-secondary leading-relaxed">
                    {insights.overall_summary}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Par Level Suggestions */}
        {insights && insights.insights.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3 px-1">
              <TrendingUp className="w-4 h-4 text-secondary" />
              <h2 className="text-caption text-secondary uppercase tracking-wide font-medium">
                Par Level Suggestions
              </h2>
            </div>
            <div className="space-y-3">
              {insights.insights.map((insight, index) => (
                <motion.div
                  key={insight.product_id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + index * 0.05 }}
                >
                  <InsightCard 
                    insight={insight} 
                    onApply={handleApplyParLevel}
                  />
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* Recommendations */}
        {insights && insights.recommendations.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3 px-1">
              <Lightbulb className="w-4 h-4 text-secondary" />
              <h2 className="text-caption text-secondary uppercase tracking-wide font-medium">
                Recommendations
              </h2>
            </div>
            <div className="bg-surface rounded-large border border-border overflow-hidden shadow-card">
              {insights.recommendations.map((rec, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + index * 0.05 }}
                  className={`flex items-start gap-3 p-4 ${
                    index !== insights.recommendations.length - 1 ? 'border-b border-border' : ''
                  }`}
                >
                  <div className="w-6 h-6 bg-accent/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-semibold text-accent">{index + 1}</span>
                  </div>
                  <p className="text-body text-primary flex-1">{rec}</p>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* Loading State */}
        {loading && !insights && (
          <div className="flex flex-col items-center justify-center py-16">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              className="w-12 h-12 bg-accent/10 rounded-full flex items-center justify-center mb-4"
            >
              <Brain className="w-6 h-6 text-accent" />
            </motion.div>
            <p className="text-body text-primary font-medium">Analyzing inventory...</p>
            <p className="text-caption text-secondary mt-1">
              AI is reviewing your stock patterns
            </p>
          </div>
        )}

        {/* Error State */}
        {error && !insights && !loading && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6 text-red-500" />
            </div>
            <p className="text-body text-primary font-medium">Analysis unavailable</p>
            <p className="text-caption text-secondary mt-1 text-center max-w-xs">
              {error}
            </p>
            <button
              onClick={fetchInsights}
              className="mt-4 px-4 py-2 bg-primary text-white rounded-standard text-sm font-medium"
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
