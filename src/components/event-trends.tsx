'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { analyzeLocalEvents, applyEventParAdjustment } from '@/app/actions/ai'
import type { EventAnalysisResponse, LocalEvent } from '@/lib/ai/types'
import {
  Calendar,
  MapPin,
  TrendingUp,
  Loader2,
  RefreshCw,
  Check,
  AlertTriangle,
  Zap,
} from 'lucide-react'

interface EventTrendsProps {
  city?: string
  onParLevelsUpdated?: () => void
}

const EVENT_TYPE_LABELS: Record<LocalEvent['type'], string> = {
  marathon: 'Marathon',
  festival: 'Festival',
  concert: 'Concert',
  sports: 'Sport',
  market: 'Markt',
  holiday: 'Feestdag',
  other: 'Evenement',
}

const IMPACT_COLORS = {
  high: 'bg-accent/10 text-accent border-accent/20',
  medium: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  low: 'bg-green-500/10 text-green-600 border-green-500/20',
}

export function EventTrends({ city = 'Antwerpen', onParLevelsUpdated }: EventTrendsProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const [analysis, setAnalysis] = useState<EventAnalysisResponse | null>(null)
  const [hasApplied, setHasApplied] = useState(false)

  const handleAnalyze = useCallback(async () => {
    setIsAnalyzing(true)
    showLoading('Zoeken naar evenementen...')

    try {
      const result = await analyzeLocalEvents(city, 7)
      
      if (result.success && result.data) {
        setAnalysis(result.data)
        setHasApplied(false)
        if (result.data.has_upcoming_events) {
          showSuccess(`${result.data.events.length} evenement(en) gevonden`)
        } else {
          showSuccess('Geen evenementen gevonden')
        }
      } else {
        showError(result.error || 'Analyse mislukt')
      }
    } catch (error) {
      showError('Analyse mislukt')
    } finally {
      setIsAnalyzing(false)
    }
  }, [city, showLoading, showSuccess, showError])

  const handleApplyAdjustment = useCallback(async () => {
    if (!analysis || analysis.recommended_par_increase === 0) return

    setIsApplying(true)
    showLoading('Par levels aanpassen...')

    try {
      const result = await applyEventParAdjustment(analysis.recommended_par_increase)
      
      if (result.success) {
        setHasApplied(true)
        showSuccess(`${result.productsUpdated} producten aangepast`)
        onParLevelsUpdated?.()
      } else {
        showError(result.error || 'Aanpassing mislukt')
      }
    } catch (error) {
      showError('Aanpassing mislukt')
    } finally {
      setIsApplying(false)
    }
  }, [analysis, showLoading, showSuccess, showError, onParLevelsUpdated])

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center">
            <Calendar className="w-4 h-4 text-accent" />
          </div>
          <div>
            <h3 className="text-body font-medium text-primary">Lokale Evenementen</h3>
            <p className="text-caption text-secondary">{city}</p>
          </div>
        </div>
        
        <button
          onClick={handleAnalyze}
          disabled={isAnalyzing}
          className="flex items-center gap-2 px-3 py-2 bg-primary/5 rounded-xl text-sm font-medium text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
        >
          {isAnalyzing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>Analyseren</span>
        </button>
      </div>

      {/* Analysis Results */}
      <AnimatePresence mode="wait">
        {analysis && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {/* Summary Card */}
            <div className="bg-surface border border-border rounded-2xl p-4">
              <p className="text-body text-primary mb-3">{analysis.summary}</p>
              
              {analysis.has_upcoming_events && analysis.recommended_par_increase > 0 && (
                <div className="flex items-center justify-between pt-3 border-t border-border">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-accent" />
                    <span className="text-body font-medium text-primary">
                      +{analysis.recommended_par_increase}% par level
                    </span>
                  </div>
                  
                  {!hasApplied ? (
                    <button
                      onClick={handleApplyAdjustment}
                      disabled={isApplying}
                      className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-xl text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-50"
                    >
                      {isApplying ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Zap className="w-4 h-4" />
                      )}
                      <span>Toepassen</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 text-green-600 rounded-xl text-sm font-medium">
                      <Check className="w-4 h-4" />
                      <span>Toegepast</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Events List */}
            {analysis.events.length > 0 && (
              <div className="space-y-2">
                <p className="text-caption text-secondary uppercase tracking-wide font-medium px-1">
                  Aankomende Evenementen
                </p>
                
                <div className="bg-surface border border-border rounded-2xl overflow-hidden divide-y divide-border">
                  {analysis.events.slice(0, 5).map((event, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-body font-medium text-primary truncate">
                            {event.name}
                          </p>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="flex items-center gap-1 text-caption text-secondary">
                              <Calendar className="w-3 h-3" />
                              {event.date}
                            </span>
                            <span className="flex items-center gap-1 text-caption text-secondary">
                              <MapPin className="w-3 h-3" />
                              {event.location}
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <span className="text-xs px-2 py-1 bg-primary/5 text-secondary rounded-lg">
                            {EVENT_TYPE_LABELS[event.type]}
                          </span>
                          <span className={`text-xs px-2 py-1 rounded-lg border ${IMPACT_COLORS[event.expected_impact]}`}>
                            {event.expected_impact === 'high' ? 'Hoog' : 
                             event.expected_impact === 'medium' ? 'Gemiddeld' : 'Laag'}
                          </span>
                        </div>
                      </div>
                      
                      {event.description && (
                        <p className="text-caption text-secondary mt-2 line-clamp-2">
                          {event.description}
                        </p>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* No Events */}
            {!analysis.has_upcoming_events && (
              <div className="bg-surface border border-border rounded-2xl p-6 text-center">
                <div className="w-12 h-12 mx-auto bg-primary/5 rounded-full flex items-center justify-center mb-3">
                  <Calendar className="w-6 h-6 text-secondary" />
                </div>
                <p className="text-body text-primary font-medium">Geen evenementen gevonden</p>
                <p className="text-caption text-secondary mt-1">
                  Par levels blijven ongewijzigd
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Initial State */}
      {!analysis && !isAnalyzing && (
        <div className="bg-surface border border-border rounded-2xl p-6 text-center">
          <div className="w-12 h-12 mx-auto bg-accent/10 rounded-full flex items-center justify-center mb-3">
            <AlertTriangle className="w-6 h-6 text-accent" />
          </div>
          <p className="text-body text-primary font-medium">Evenementen Detectie</p>
          <p className="text-caption text-secondary mt-1 mb-4">
            Analyseer lokale evenementen om par levels automatisch aan te passen
          </p>
          <button
            onClick={handleAnalyze}
            className="px-4 py-2 bg-accent text-white rounded-xl text-sm font-medium hover:bg-accent/90 transition-colors"
          >
            Start Analyse
          </button>
        </div>
      )}
    </div>
  )
}

