/**
 * Proactive Insights Engine
 * Combines stock data, sales history, and local events to generate
 * intelligent ordering recommendations
 */

import Groq from 'groq-sdk'
import { z } from 'zod'
import { searchLocalEvents } from './tavily'
import type { LocalEvent } from './types'
import type { Product } from '@/lib/supabase/types'

// Initialize Groq client
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
})

const MODEL = 'llama-3.1-70b-versatile'

// ============================================
// TYPES
// ============================================

export interface ProductSalesData {
  productId: string
  productName: string
  sku: string | null
  category: string | null
  stockActual: number
  stockParMin: number
  totalSold7Days: number
  avgDailySales: number
  daysUntilStockout: number | null // null = infinite (no sales)
  deficit: number
}

export interface OrderRecommendation {
  productId: string
  productName: string
  sku: string | null
  currentStock: number
  parLevel: number
  suggestedQuantity: number
  priority: 'critical' | 'high' | 'medium' | 'low'
  reason: string
  daysUntilStockout: number | null
  avgDailySales: number
}

export interface ProactiveInsightsResponse {
  recommendations: OrderRecommendation[]
  summary: string
  eventContext: {
    hasUpcomingEvents: boolean
    events: LocalEvent[]
    parAdjustmentPercent: number
    eventSummary: string
  }
  analysisMetadata: {
    productsAnalyzed: number
    productsAtRisk: number
    totalSuggestedItems: number
    analysisDate: string
    salesDataDays: number
  }
  urgencyLevel: 'critical' | 'high' | 'moderate' | 'low'
}

// Zod schemas for validation
const orderRecommendationSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  sku: z.string().nullable(),
  currentStock: z.number(),
  parLevel: z.number(),
  suggestedQuantity: z.number(),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
  reason: z.string(),
  daysUntilStockout: z.number().nullable(),
  avgDailySales: z.number(),
})

const proactiveInsightsResponseSchema = z.object({
  recommendations: z.array(orderRecommendationSchema),
  summary: z.string(),
  urgencyLevel: z.enum(['critical', 'high', 'moderate', 'low']),
})

// ============================================
// DATA AGGREGATION
// ============================================

export function aggregateProductData(
  products: Product[],
  salesHistory: Map<string, { totalSold: number; avgDailySales: number }>,
  salesDays: number = 7
): ProductSalesData[] {
  return products.map(product => {
    const sales = salesHistory.get(product.syrve_id || product.id) || {
      totalSold: 0,
      avgDailySales: 0,
    }

    // Calculate days until stockout based on average daily sales
    let daysUntilStockout: number | null = null
    if (sales.avgDailySales > 0) {
      daysUntilStockout = Math.floor(product.stock_actual / sales.avgDailySales)
    }

    return {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      category: product.category,
      stockActual: product.stock_actual,
      stockParMin: product.stock_par_min,
      totalSold7Days: sales.totalSold,
      avgDailySales: Math.round(sales.avgDailySales * 10) / 10,
      daysUntilStockout,
      deficit: Math.max(0, product.stock_par_min - product.stock_actual),
    }
  })
}

// ============================================
// GROQ ANALYSIS
// ============================================

const PROACTIVE_INSIGHTS_PROMPT = `Je bent de assistent-manager van Le Pain Quotidien, een premium bakkerij. Je taak is om stock-niveaus te analyseren en proactieve besteladviezen te genereren.

CONTEXT:
- Je analyseert de huidige voorraad, par levels (minimum voorraad), en verkoopsnelheid
- Je doel is om stockouts te voorkomen door tijdig te bestellen
- Producten die binnen 48 uur hun par level raken zijn prioriteit

ANALYSE INSTRUCTIES:
1. Bekijk de huidige stock vs par level
2. Bereken hoeveel dagen de voorraad nog meegaat op basis van de gemiddelde dagelijkse verkoop
3. Identificeer producten die binnen 48 uur hun par level raken
4. Genereer besteladviezen met hoeveelheden die de voorraad aanvullen tot 20% boven par level

PRIORITEIT BEPALING:
- CRITICAL: Stock raakt op binnen 24 uur OF al onder par level
- HIGH: Stock raakt par level binnen 48 uur
- MEDIUM: Stock raakt par level binnen 5 dagen
- LOW: Stock is veilig maar kan geoptimaliseerd worden

LOKALE EVENTS CONTEXT:
Als er lokale evenementen zijn (marathons, festivals, etc.), verhoog dan de aanbevolen hoeveelheden met het aangegeven percentage.

Je MOET antwoorden met valid JSON in dit formaat:
{
  "recommendations": [
    {
      "productId": "string",
      "productName": "string",
      "sku": "string of null",
      "currentStock": number,
      "parLevel": number,
      "suggestedQuantity": number,
      "priority": "critical" | "high" | "medium" | "low",
      "reason": "string (korte uitleg in het Nederlands)",
      "daysUntilStockout": number of null,
      "avgDailySales": number
    }
  ],
  "summary": "string (2-3 zinnen samenvatting in het Nederlands)",
  "urgencyLevel": "critical" | "high" | "moderate" | "low"
}`

export async function generateProactiveInsights(
  productsWithSales: ProductSalesData[],
  events: LocalEvent[],
  parAdjustmentPercent: number = 0
): Promise<{
  recommendations: OrderRecommendation[]
  summary: string
  urgencyLevel: 'critical' | 'high' | 'moderate' | 'low'
}> {
  // Filter products that need attention
  const productsAtRisk = productsWithSales.filter(p => {
    // Below par level
    if (p.stockActual < p.stockParMin) return true
    // Will hit par level within 5 days
    if (p.daysUntilStockout !== null && p.daysUntilStockout <= 5) return true
    // High sales velocity
    if (p.avgDailySales > 0 && p.stockActual < p.avgDailySales * 3) return true
    return false
  })

  if (productsAtRisk.length === 0) {
    return {
      recommendations: [],
      summary: 'Alle producten hebben voldoende voorraad. Geen bestellingen nodig op dit moment.',
      urgencyLevel: 'low',
    }
  }

  // Build event context string
  let eventContext = ''
  if (events.length > 0) {
    const highImpactEvents = events.filter(e => e.expected_impact === 'high')
    eventContext = `

LOKALE EVENEMENTEN:
${events.map(e => `- ${e.name} (${e.date}): ${e.type}, impact: ${e.expected_impact}`).join('\n')}

${parAdjustmentPercent > 0 ? `AANBEVOLEN PAR LEVEL VERHOGING: ${parAdjustmentPercent}% vanwege aankomende evenementen.` : ''}
${highImpactEvents.length > 0 ? 'LET OP: Er zijn hoge-impact evenementen! Verhoog bestellingen significant.' : ''}`
  }

  const userPrompt = `Analyseer deze voorraadgegevens en genereer besteladviezen:

PRODUCT DATA (met verkoopgeschiedenis van 7 dagen):
${JSON.stringify(productsAtRisk, null, 2)}
${eventContext}

Genereer een lijst met besteladviezen voor producten die aandacht nodig hebben.`

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: PROACTIVE_INSIGHTS_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 3000,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from Groq')
    }

    const parsed = JSON.parse(content)
    const validated = proactiveInsightsResponseSchema.parse(parsed)

    // Apply par adjustment if events require it
    if (parAdjustmentPercent > 0) {
      validated.recommendations = validated.recommendations.map((rec: any) => ({
        ...rec,
        suggestedQuantity: Math.ceil(rec.suggestedQuantity * (1 + parAdjustmentPercent / 100)),
        reason: `${rec.reason} (+${parAdjustmentPercent}% vanwege lokale evenementen)`,
      }))
    }

    return validated as any
  } catch (error) {
    console.error('Groq proactive insights error:', error)
    return generateFallbackInsights(productsAtRisk, parAdjustmentPercent)
  }
}

function generateFallbackInsights(
  products: ProductSalesData[],
  parAdjustmentPercent: number
): {
  recommendations: OrderRecommendation[]
  summary: string
  urgencyLevel: 'critical' | 'high' | 'moderate' | 'low'
} {
  const recommendations: OrderRecommendation[] = products
    .sort((a, b) => {
      // Sort by urgency: below par first, then by days until stockout
      if (a.stockActual < a.stockParMin && b.stockActual >= b.stockParMin) return -1
      if (b.stockActual < b.stockParMin && a.stockActual >= a.stockParMin) return 1
      
      const aDays = a.daysUntilStockout ?? Infinity
      const bDays = b.daysUntilStockout ?? Infinity
      return aDays - bDays
    })
    .slice(0, 10)
    .map(p => {
      let priority: 'critical' | 'high' | 'medium' | 'low'
      if (p.stockActual < p.stockParMin || (p.daysUntilStockout !== null && p.daysUntilStockout <= 1)) {
        priority = 'critical'
      } else if (p.daysUntilStockout !== null && p.daysUntilStockout <= 2) {
        priority = 'high'
      } else if (p.daysUntilStockout !== null && p.daysUntilStockout <= 5) {
        priority = 'medium'
      } else {
        priority = 'low'
      }

      // Calculate suggested quantity: bring to 120% of par level
      const targetStock = Math.ceil(p.stockParMin * 1.2 * (1 + parAdjustmentPercent / 100))
      const suggestedQuantity = Math.max(0, targetStock - p.stockActual)

      let reason = ''
      if (p.stockActual < p.stockParMin) {
        reason = `Voorraad is ${p.deficit} onder par level`
      } else if (p.daysUntilStockout !== null) {
        reason = `Voorraad raakt op in ${p.daysUntilStockout} dagen bij huidige verkoopsnelheid`
      } else {
        reason = 'Preventieve aanvulling aanbevolen'
      }

      if (parAdjustmentPercent > 0) {
        reason += ` (+${parAdjustmentPercent}% vanwege lokale evenementen)`
      }

      return {
        productId: p.productId,
        productName: p.productName,
        sku: p.sku,
        currentStock: p.stockActual,
        parLevel: p.stockParMin,
        suggestedQuantity,
        priority,
        reason,
        daysUntilStockout: p.daysUntilStockout,
        avgDailySales: p.avgDailySales,
      }
    })
    .filter(r => r.suggestedQuantity > 0)

  const criticalCount = recommendations.filter(r => r.priority === 'critical').length
  const highCount = recommendations.filter(r => r.priority === 'high').length

  let urgencyLevel: 'critical' | 'high' | 'moderate' | 'low'
  if (criticalCount > 0) {
    urgencyLevel = 'critical'
  } else if (highCount > 0) {
    urgencyLevel = 'high'
  } else if (recommendations.length > 0) {
    urgencyLevel = 'moderate'
  } else {
    urgencyLevel = 'low'
  }

  const summary = `${recommendations.length} producten hebben aandacht nodig. ${criticalCount > 0 ? `${criticalCount} kritiek` : ''} ${highCount > 0 ? `${highCount} hoge prioriteit` : ''}. Totaal ${recommendations.reduce((sum, r) => sum + r.suggestedQuantity, 0)} items aanbevolen.`

  return {
    recommendations,
    summary: summary.trim(),
    urgencyLevel,
  }
}

// ============================================
// MAIN FUNCTION
// ============================================

export async function getProactiveInsights(
  products: Product[],
  salesHistory: Map<string, { totalSold: number; avgDailySales: number }>,
  location: string = 'Antwerpen',
  salesDays: number = 7
): Promise<ProactiveInsightsResponse> {
  // Step 1: Aggregate product data with sales history
  const productsWithSales = aggregateProductData(products, salesHistory, salesDays)

  // Step 2: Search for local events using Tavily
  let events: LocalEvent[] = []
  let parAdjustmentPercent = 0
  let eventSummary = 'Geen aankomende evenementen gevonden.'

  try {
    const eventSearch = await searchLocalEvents(location, 7)
    events = eventSearch.events

    if (events.length > 0) {
      // Calculate par adjustment based on event impact
      const highImpactEvents = events.filter(e => e.expected_impact === 'high')
      const mediumImpactEvents = events.filter(e => e.expected_impact === 'medium')

      if (highImpactEvents.length > 0) {
        parAdjustmentPercent = 30
        eventSummary = `${highImpactEvents.length} hoge-impact evenement(en) gevonden. Aanbevolen voorraadverhoging: +${parAdjustmentPercent}%.`
      } else if (mediumImpactEvents.length > 0) {
        parAdjustmentPercent = 15
        eventSummary = `${mediumImpactEvents.length} medium-impact evenement(en) gevonden. Aanbevolen voorraadverhoging: +${parAdjustmentPercent}%.`
      } else if (events.length > 0) {
        parAdjustmentPercent = 10
        eventSummary = `${events.length} lokale evenement(en) gevonden. Kleine voorraadverhoging aanbevolen: +${parAdjustmentPercent}%.`
      }
    }
  } catch (error) {
    console.error('Failed to search events:', error)
  }

  // Step 3: Generate insights with Groq
  const { recommendations, summary, urgencyLevel } = await generateProactiveInsights(
    productsWithSales,
    events,
    parAdjustmentPercent
  )

  // Step 4: Compile response
  const productsAtRisk = productsWithSales.filter(p => 
    p.stockActual < p.stockParMin || 
    (p.daysUntilStockout !== null && p.daysUntilStockout <= 5)
  )

  return {
    recommendations,
    summary,
    eventContext: {
      hasUpcomingEvents: events.length > 0,
      events,
      parAdjustmentPercent,
      eventSummary,
    },
    analysisMetadata: {
      productsAnalyzed: products.length,
      productsAtRisk: productsAtRisk.length,
      totalSuggestedItems: recommendations.reduce((sum, r) => sum + r.suggestedQuantity, 0),
      analysisDate: new Date().toISOString(),
      salesDataDays: salesDays,
    },
    urgencyLevel,
  }
}

// ============================================
// CART GENERATION
// ============================================

export interface CartItem {
  productId: string
  productName: string
  sku: string | null
  haviId: string | null
  quantity: number
}

export function generateCartFromRecommendations(
  recommendations: OrderRecommendation[],
  products: Product[]
): CartItem[] {
  const productMap = new Map(products.map(p => [p.id, p]))

  return recommendations
    .filter(r => r.suggestedQuantity > 0)
    .map(r => {
      const product = productMap.get(r.productId)
      return {
        productId: r.productId,
        productName: r.productName,
        sku: r.sku,
        haviId: product?.havi_id || null,
        quantity: r.suggestedQuantity,
      }
    })
}

