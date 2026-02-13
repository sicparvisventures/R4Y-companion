'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { EventTrendsDemo } from '@/components/event-trends-demo'
import { ProactiveInsightsDemo } from '@/components/proactive-insights-demo'
import type { InsightsResponse, ProductInsight } from '@/lib/ai/types'
import { 
  Brain, 
  TrendingUp, 
  Minus,
  AlertCircle,
  CheckCircle,
  Sparkles,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Lightbulb
} from 'lucide-react'

// Mock insights data
const MOCK_INSIGHTS: InsightsResponse = {
  insights: [
    {
      product_id: '7',
      product_name: 'Butter (Unsalted)',
      current_par: 15,
      suggested_par: 20,
      trend: 'increasing',
      confidence: 85,
      reasoning: 'Consistently running 30% below par. High usage in bakery items suggests increasing demand.',
    },
    {
      product_id: '4',
      product_name: 'Espresso Beans',
      current_par: 20,
      suggested_par: 25,
      trend: 'increasing',
      confidence: 78,
      reasoning: 'Morning rush consistently depletes stock. Consider higher par for peak hours.',
    },
    {
      product_id: '10',
      product_name: 'Napkins (Pack)',
      current_par: 10,
      suggested_par: 15,
      trend: 'stable',
      confidence: 72,
      reasoning: 'Frequently at critical levels. Small buffer increase recommended.',
    },
    {
      product_id: '1',
      product_name: 'Croissant',
      current_par: 50,
      suggested_par: 45,
      trend: 'decreasing',
      confidence: 65,
      reasoning: 'Slight overstock observed. Consider reducing to minimize waste.',
    },
  ],
  overall_summary: 'Your inventory health is moderate at 64%. Several key items are consistently running below par levels, particularly in the Ingredients and Beverages categories. The Bakery category is well-managed with minor optimization opportunities.',
  recommendations: [
    'Increase par levels for high-turnover ingredients like butter and flour',
    'Review beverage stock before morning rush hours',
    'Consider automated reorder triggers for critical supplies',
    'Monitor croissant demand - current par may be slightly high',
    'Schedule weekly inventory audits to catch discrepancies early',
  ],
  health_score: 64,
}

function HealthScoreRing({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 45
  const strokeDashoffset = circumference - (score / 100) * circumference
  
  const getScoreColor = (s: number) => {
    if (s >= 80) return '#22C55E'
    if (s >= 60) return '#FF7F50'
    return '#EF4444'
  }

  return (
    <div className="relative w-32 h-32">
      <svg className="w-full h-full transform -rotate-90">
        <circle
          cx="64"
          cy="64"
          r="45"
          fill="none"
          stroke="#E5E5EA"
          strokeWidth="8"
        />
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
  const [applied, setApplied] = useState(false)
  const parChange = insight.suggested_par - insight.current_par
  const isIncrease = parChange > 0

  const handleApply = async () => {
    setApplying(true)
    await new Promise(resolve => setTimeout(resolve, 800))
    setApplying(false)
    setApplied(true)
    onApply(insight.product_id, insight.suggested_par)
  }

  if (applied) {
    return (
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{ opacity: 0, scale: 0.95, height: 0, marginBottom: 0 }}
        transition={{ delay: 0.3, duration: 0.3 }}
        className="bg-green-50 rounded-large border border-green-200 p-4 overflow-hidden"
      >
        <div className="flex items-center gap-2 text-green-700">
          <CheckCircle className="w-5 h-5" />
          <span className="font-medium">Par level updated to {insight.suggested_par}</span>
        </div>
      </motion.div>
    )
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

export default function DemoInsightsPage() {
  const { showLoading, showSuccess } = useIslandStore()
  const [insights, setInsights] = useState<InsightsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchInsights = async () => {
    setLoading(true)
    showLoading('Analyzing inventory...')
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1500))
    
    setInsights(MOCK_INSIGHTS)
    showSuccess('Analysis complete')
    setLoading(false)
  }

  const handleApplyParLevel = (productId: string, newPar: number) => {
    showSuccess('Par level updated')
    // Remove the insight from the list after a delay
    setTimeout(() => {
      setInsights(prev => {
        if (!prev) return prev
        return {
          ...prev,
          insights: prev.insights.filter(i => i.product_id !== productId),
        }
      })
    }, 600)
  }

  useEffect(() => {
    fetchInsights()
  }, [])

  return (
    <div className="min-h-full pb-24">
      {/* Header */}
      <div className="px-4 pt-4 pb-6">
        <div className="flex items-end justify-between mb-2">
          <div>
            <p className="text-caption text-secondary">Demo Bakery</p>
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
        {/* Proactive Insights - AI Ordering Recommendations */}
        <ProactiveInsightsDemo 
          location="Antwerpen"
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
                      <span className="text-primary font-medium">11</span>
                      <span className="text-secondary ml-1">products</span>
                    </div>
                    <div>
                      <span className="text-accent font-medium">5</span>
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
              <AnimatePresence>
                {insights.insights.map((insight, index) => (
                  <motion.div
                    key={insight.product_id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + index * 0.05 }}
                    layout
                  >
                    <InsightCard 
                      insight={insight} 
                      onApply={handleApplyParLevel}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </section>
        )}

        {/* Event Trends - Tavily Integration (Demo) */}
        <section>
          <EventTrendsDemo 
            city="Antwerpen" 
            onParLevelsUpdated={fetchInsights}
          />
        </section>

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
      </div>
    </div>
  )
}

