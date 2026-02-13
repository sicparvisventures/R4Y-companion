import Groq from 'groq-sdk'
import { 
  type ProductForAI, 
  type SmartOrderResponse, 
  type InsightsResponse,
  type VoiceCommandResult,
  type LocalEvent,
  type EventAnalysisResponse,
  smartOrderResponseSchema,
  insightsResponseSchema,
  voiceCommandResultSchema,
  eventAnalysisResponseSchema,
  prepareProductsForAI 
} from './types'
import type { Product } from '@/lib/supabase/types'

// Initialize Groq client
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
})

const MODEL = 'llama-3.1-70b-versatile'

// ============================================
// SMART ORDER GENERATION
// ============================================

const SMART_ORDER_SYSTEM_PROMPT = `You are an inventory management AI assistant for LPQ (Le Pain Quotidien), a premium bakery chain. Your role is to analyze current stock levels against par (minimum) levels and generate smart ordering suggestions.

Context:
- LPQ is a bakery/cafe serving fresh baked goods, beverages, and ingredients
- Products below par level need to be restocked
- Priority should consider: deficit size, product category importance, and typical turnover

Rules:
1. Only suggest orders for products that are at or below par level
2. Suggest quantities that bring stock to par level plus a small buffer (10-20%)
3. Prioritize: Bakery items > Beverages > Ingredients > Supplies
4. Be concise but actionable in your reasoning

You must respond with valid JSON matching this exact structure:
{
  "suggestions": [
    {
      "product_id": "string",
      "product_name": "string",
      "current_stock": number,
      "par_level": number,
      "suggested_quantity": number,
      "priority": "high" | "medium" | "low",
      "reason": "string (brief explanation)"
    }
  ],
  "summary": "string (2-3 sentence overview)",
  "total_items": number,
  "estimated_urgency": "critical" | "moderate" | "low"
}`

export async function generateSmartOrder(products: Product[]): Promise<SmartOrderResponse> {
  const productsForAI = prepareProductsForAI(products)
  const lowStockProducts = productsForAI.filter(p => p.deficit > 0)

  if (lowStockProducts.length === 0) {
    return {
      suggestions: [],
      summary: 'All products are at or above par levels. No orders needed at this time.',
      total_items: 0,
      estimated_urgency: 'low',
    }
  }

  const userPrompt = `Analyze these products and generate ordering suggestions:

${JSON.stringify(lowStockProducts, null, 2)}

Generate a smart order that prioritizes the most critical items.`

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: SMART_ORDER_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 2000,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from Groq')
    }

    const parsed = JSON.parse(content)
    const validated = smartOrderResponseSchema.parse(parsed)
    
    return validated as SmartOrderResponse
  } catch (error) {
    console.error('Groq smart order error:', error)
    
    // Fallback: Generate basic suggestions without AI
    return generateFallbackOrder(lowStockProducts)
  }
}

function generateFallbackOrder(products: ProductForAI[]): SmartOrderResponse {
  const suggestions = products
    .sort((a, b) => b.deficit - a.deficit)
    .map(p => ({
      product_id: p.id,
      product_name: p.name,
      current_stock: p.stock_actual,
      par_level: p.stock_par_min,
      suggested_quantity: Math.ceil(p.deficit * 1.15), // 15% buffer
      priority: p.deficit > p.stock_par_min * 0.5 ? 'high' as const : 
                p.deficit > p.stock_par_min * 0.25 ? 'medium' as const : 'low' as const,
      reason: `Stock is ${p.deficit} units below par level`,
    }))

  return {
    suggestions,
    summary: `${suggestions.length} products need restocking. ${suggestions.filter(s => s.priority === 'high').length} are high priority.`,
    total_items: suggestions.reduce((sum, s) => sum + s.suggested_quantity, 0),
    estimated_urgency: suggestions.some(s => s.priority === 'high') ? 'critical' : 'moderate',
  }
}

// ============================================
// INSIGHTS GENERATION
// ============================================

const INSIGHTS_SYSTEM_PROMPT = `You are an inventory analytics AI for LPQ (Le Pain Quotidien), a premium bakery chain. Analyze product stock patterns and provide actionable insights.

Your analysis should:
1. Identify products consistently running below par levels
2. Suggest adjusted par levels based on apparent demand
3. Provide a health score (0-100) for overall inventory management
4. Give specific, actionable recommendations

Consider:
- Bakery items have high turnover and spoilage risk
- Beverages need consistent availability
- Seasonal patterns may affect demand
- Buffer stock is important for customer satisfaction

You must respond with valid JSON matching this exact structure:
{
  "insights": [
    {
      "product_id": "string",
      "product_name": "string",
      "current_par": number,
      "suggested_par": number,
      "trend": "increasing" | "stable" | "decreasing",
      "confidence": number (0-100),
      "reasoning": "string"
    }
  ],
  "overall_summary": "string (3-4 sentences analyzing the inventory health)",
  "recommendations": ["string array of 3-5 specific action items"],
  "health_score": number (0-100)
}`

export async function generateInsights(products: Product[]): Promise<InsightsResponse> {
  const productsForAI = prepareProductsForAI(products)

  const userPrompt = `Analyze this inventory data and provide insights:

${JSON.stringify(productsForAI, null, 2)}

Focus on:
1. Products that are frequently below par
2. Par levels that may need adjustment
3. Overall inventory health assessment
4. Specific recommendations for improvement`

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: INSIGHTS_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
      max_tokens: 2500,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from Groq')
    }

    const parsed = JSON.parse(content)
    const validated = insightsResponseSchema.parse(parsed)
    
    return validated as InsightsResponse
  } catch (error) {
    console.error('Groq insights error:', error)
    
    // Fallback insights
    return generateFallbackInsights(productsForAI)
  }
}

function generateFallbackInsights(products: ProductForAI[]): InsightsResponse {
  const lowStockProducts = products.filter(p => p.deficit > 0)
  const healthScore = Math.round(100 - (lowStockProducts.length / products.length) * 100)

  const insights = lowStockProducts.slice(0, 5).map(p => ({
    product_id: p.id,
    product_name: p.name,
    current_par: p.stock_par_min,
    suggested_par: Math.ceil(p.stock_par_min * 1.2),
    trend: 'increasing' as const,
    confidence: 70,
    reasoning: `Currently ${p.deficit} units below par. Consider increasing par level to prevent stockouts.`,
  }))

  return {
    insights,
    overall_summary: `${lowStockProducts.length} of ${products.length} products are below par levels. Inventory health is ${healthScore > 70 ? 'good' : healthScore > 40 ? 'moderate' : 'needs attention'}.`,
    recommendations: [
      'Review par levels for frequently low-stock items',
      'Consider increasing order frequency for high-turnover products',
      'Monitor seasonal demand patterns',
    ],
    health_score: healthScore,
  }
}

// ============================================
// VOICE COMMAND PARSING
// ============================================

const VOICE_COMMAND_SYSTEM_PROMPT = `Je bent een AI-assistent voor LPQ (Le Pain Quotidien) die spraakcommando's van managers vertaalt naar database-updates.

Je taak is om Nederlandse spraakcommando's te begrijpen en te vertalen naar gestructureerde acties.

Ondersteunde commando's:
1. Stock updates: "Zet de stock van [product] op [nummer]"
2. Par level updates: "Zet de par level van [product] op [nummer]"
3. Variaties: "voorraad", "stock", "minimum", "par", etc.

Voorbeelden:
- "Zet de stock van baguettes op vijftien" → update stock_actual to 15 for baguettes
- "Voorraad croissants is nu twintig" → update stock_actual to 20 for croissants
- "Par level van espresso beans naar dertig" → update stock_par_min to 30 for espresso beans
- "Minimum voorraad melk op tien zetten" → update stock_par_min to 10 for melk

Je moet antwoorden met valid JSON in dit formaat:
{
  "success": boolean,
  "action": "update_stock" | "update_par" | "unknown",
  "product_name": "string of null",
  "value": number of null,
  "field": "stock_actual" | "stock_par_min" | null,
  "confidence": number (0-100),
  "error": "string (alleen als success=false)"
}

Wees flexibel met productnamen - match op gedeeltelijke namen.
Converteer geschreven getallen (vijftien, twintig) naar nummers.`

export async function parseVoiceCommand(
  transcript: string,
  availableProducts: Array<{ id: string; name: string }>
): Promise<VoiceCommandResult> {
  const userPrompt = `Vertaal dit spraakcommando naar een database actie:

"${transcript}"

Beschikbare producten:
${availableProducts.map(p => `- ${p.name} (id: ${p.id})`).join('\n')}

Match het product in het commando met een van de beschikbare producten.`

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: VOICE_COMMAND_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 500,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from Groq')
    }

    const parsed = JSON.parse(content)
    const validated = voiceCommandResultSchema.parse(parsed)

    // Find the matching product ID
    let productId: string | null = null
    if (validated.product_name) {
      const productNameLower = validated.product_name.toLowerCase()
      const matchedProduct = availableProducts.find(p => 
        p.name.toLowerCase().includes(productNameLower) ||
        productNameLower.includes(p.name.toLowerCase())
      )
      productId = matchedProduct?.id || null
    }

    return {
      ...validated,
      product_id: productId,
      original_text: transcript,
    } as VoiceCommandResult
  } catch (error) {
    console.error('Groq voice command error:', error)
    return {
      success: false,
      action: 'unknown',
      product_name: null,
      product_id: null,
      value: null,
      field: null,
      original_text: transcript,
      confidence: 0,
      error: error instanceof Error ? error.message : 'Failed to parse command',
    }
  }
}

// ============================================
// EVENT ANALYSIS
// ============================================

const EVENT_ANALYSIS_SYSTEM_PROMPT = `Je bent een AI-assistent voor LPQ (Le Pain Quotidien) die lokale evenementen analyseert om de impact op de bakkerij te voorspellen.

Je taak is om evenementen te analyseren en te bepalen of de par levels tijdelijk verhoogd moeten worden.

Factoren om te overwegen:
1. Type evenement (marathon = hoge impact, kleine markt = lage impact)
2. Verwacht aantal bezoekers
3. Locatie ten opzichte van de bakkerij
4. Tijd van het evenement (ochtend = meer ontbijt, middag = meer lunch)

Impact richtlijnen:
- Marathon/groot sportevenement: 30-50% verhoging
- Festival/concert: 20-40% verhoging  
- Markt/beurs: 10-20% verhoging
- Kleine lokale evenementen: 5-10% verhoging

Je moet antwoorden met valid JSON in dit formaat:
{
  "events": [
    {
      "name": "string",
      "date": "string",
      "type": "marathon" | "festival" | "concert" | "sports" | "market" | "holiday" | "other",
      "location": "string",
      "expected_impact": "high" | "medium" | "low",
      "description": "string"
    }
  ],
  "has_upcoming_events": boolean,
  "recommended_par_increase": number (percentage, bijv. 30 voor 30%),
  "summary": "string (korte samenvatting in het Nederlands)",
  "analysis_date": "string (YYYY-MM-DD)",
  "location_searched": "string"
}`

export async function analyzeEventsForParAdjustment(
  events: LocalEvent[],
  location: string
): Promise<EventAnalysisResponse> {
  if (events.length === 0) {
    return {
      events: [],
      has_upcoming_events: false,
      recommended_par_increase: 0,
      summary: 'Geen aankomende evenementen gevonden die de vraag kunnen beïnvloeden.',
      analysis_date: new Date().toISOString().split('T')[0],
      location_searched: location,
    }
  }

  const userPrompt = `Analyseer deze evenementen voor ${location} en bepaal de aanbevolen par level verhoging:

${JSON.stringify(events, null, 2)}

Geef een aanbeveling voor tijdelijke par level verhoging.`

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: EVENT_ANALYSIS_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 1500,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from Groq')
    }

    const parsed = JSON.parse(content)
    const validated = eventAnalysisResponseSchema.parse(parsed)
    
    return validated as EventAnalysisResponse
  } catch (error) {
    console.error('Groq event analysis error:', error)
    
    // Fallback analysis
    const highImpactEvents = events.filter(e => e.expected_impact === 'high')
    const mediumImpactEvents = events.filter(e => e.expected_impact === 'medium')
    
    let recommendedIncrease = 0
    if (highImpactEvents.length > 0) {
      recommendedIncrease = 30
    } else if (mediumImpactEvents.length > 0) {
      recommendedIncrease = 15
    } else if (events.length > 0) {
      recommendedIncrease = 10
    }

    return {
      events,
      has_upcoming_events: events.length > 0,
      recommended_par_increase: recommendedIncrease,
      summary: `${events.length} evenement(en) gevonden. ${highImpactEvents.length > 0 ? 'Hoge impact verwacht.' : 'Matige impact verwacht.'}`,
      analysis_date: new Date().toISOString().split('T')[0],
      location_searched: location,
    }
  }
}

