import { z } from 'zod'
import type { Product } from '@/lib/supabase/types'

// ============================================
// GROQ - Smart Order Types
// ============================================

export interface ProductForAI {
  id: string
  name: string
  sku: string | null
  category: string | null
  stock_actual: number
  stock_par_min: number
  deficit: number // How much below par
}

export interface OrderSuggestion {
  product_id: string
  product_name: string
  current_stock: number
  par_level: number
  suggested_quantity: number
  priority: 'high' | 'medium' | 'low'
  reason: string
}

export interface SmartOrderResponse {
  suggestions: OrderSuggestion[]
  summary: string
  total_items: number
  estimated_urgency: 'critical' | 'moderate' | 'low'
}

// Zod schema for validating Groq response
export const orderSuggestionSchema = z.object({
  product_id: z.string(),
  product_name: z.string(),
  current_stock: z.number(),
  par_level: z.number(),
  suggested_quantity: z.number(),
  priority: z.enum(['high', 'medium', 'low']),
  reason: z.string(),
})

export const smartOrderResponseSchema = z.object({
  suggestions: z.array(orderSuggestionSchema),
  summary: z.string(),
  total_items: z.number(),
  estimated_urgency: z.enum(['critical', 'moderate', 'low']),
})

// ============================================
// GROQ - Insights Types
// ============================================

export interface ProductInsight {
  product_id: string
  product_name: string
  current_par: number
  suggested_par: number
  trend: 'increasing' | 'stable' | 'decreasing'
  confidence: number // 0-100
  reasoning: string
}

export interface InsightsResponse {
  insights: ProductInsight[]
  overall_summary: string
  recommendations: string[]
  health_score: number // 0-100
}

export const productInsightSchema = z.object({
  product_id: z.string(),
  product_name: z.string(),
  current_par: z.number(),
  suggested_par: z.number(),
  trend: z.enum(['increasing', 'stable', 'decreasing']),
  confidence: z.number().min(0).max(100),
  reasoning: z.string(),
})

export const insightsResponseSchema = z.object({
  insights: z.array(productInsightSchema),
  overall_summary: z.string(),
  recommendations: z.array(z.string()),
  health_score: z.number().min(0).max(100),
})

// ============================================
// TAVILY - Image Search Types
// ============================================

export interface TavilySearchResult {
  title: string
  url: string
  content: string
  score: number
}

export interface TavilyImageResult {
  url: string
  description: string
}

export interface ProductImageSearchResult {
  product_id: string
  image_url: string | null
  source: string | null
  confidence: number
}

// ============================================
// TAVILY - Local Event Detection Types
// ============================================

export interface LocalEvent {
  name: string
  date: string
  type: 'marathon' | 'festival' | 'concert' | 'sports' | 'market' | 'holiday' | 'other'
  location: string
  expected_impact: 'high' | 'medium' | 'low'
  description: string
  source_url?: string
}

export interface EventAnalysisResponse {
  events: LocalEvent[]
  has_upcoming_events: boolean
  recommended_par_increase: number // Percentage (e.g., 30 for 30%)
  summary: string
  analysis_date: string
  location_searched: string
}

export const localEventSchema = z.object({
  name: z.string(),
  date: z.string(),
  type: z.enum(['marathon', 'festival', 'concert', 'sports', 'market', 'holiday', 'other']),
  location: z.string(),
  expected_impact: z.enum(['high', 'medium', 'low']),
  description: z.string(),
  source_url: z.string().optional(),
})

export const eventAnalysisResponseSchema = z.object({
  events: z.array(localEventSchema),
  has_upcoming_events: z.boolean(),
  recommended_par_increase: z.number().min(0).max(100),
  summary: z.string(),
  analysis_date: z.string(),
  location_searched: z.string(),
})

// ============================================
// GROQ - Voice Command Types
// ============================================

export interface VoiceCommandResult {
  success: boolean
  action: 'update_stock' | 'update_par' | 'unknown'
  product_name: string | null
  product_id: string | null
  value: number | null
  field: 'stock_actual' | 'stock_par_min' | null
  original_text: string
  confidence: number
  error?: string
}

export const voiceCommandResultSchema = z.object({
  success: z.boolean(),
  action: z.enum(['update_stock', 'update_par', 'unknown']),
  product_name: z.string().nullable(),
  value: z.number().nullable(),
  field: z.enum(['stock_actual', 'stock_par_min']).nullable(),
  confidence: z.number().min(0).max(100),
  error: z.string().optional(),
})

// ============================================
// Helper Functions
// ============================================

export function prepareProductsForAI(products: Product[]): ProductForAI[] {
  return products.map(p => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    stock_actual: p.stock_actual,
    stock_par_min: p.stock_par_min,
    deficit: Math.max(0, p.stock_par_min - p.stock_actual),
  }))
}

export function getLowStockProducts(products: Product[]): Product[] {
  return products.filter(p => p.stock_actual < p.stock_par_min)
}

