/**
 * AI-powered Product Mapping
 * Uses Groq to suggest mappings between Syrve products and HAVI catalog items
 */

import Groq from 'groq-sdk'
import { z } from 'zod'
import type { HaviCatalogItem } from '@/lib/supabase/types'

// Initialize Groq client
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
})

const MODEL = 'llama-3.1-70b-versatile'

// ============================================
// TYPES
// ============================================

export interface SyrveProductForMapping {
  syrve_id: string
  name: string
  sku: string | null
  category: string | null
}

export interface HaviProductForMapping {
  product_code: string
  description: string
  category: string | null
  unit_of_measure: string | null
  pack_size: string | null
  unit_price: number | null
}

export interface MappingSuggestion {
  syrve_id: string
  syrve_name: string
  havi_id: string | null
  havi_name: string | null
  confidence: number // 0-100
  reason: string
}

export interface AutoMapResponse {
  suggestions: MappingSuggestion[]
  unmapped: string[] // syrve_ids that couldn't be matched
  summary: string
}

// Zod schema for validation
const mappingSuggestionSchema = z.object({
  syrve_id: z.string(),
  syrve_name: z.string(),
  havi_id: z.string().nullable(),
  havi_name: z.string().nullable(),
  confidence: z.number().min(0).max(100),
  reason: z.string(),
})

const autoMapResponseSchema = z.object({
  suggestions: z.array(mappingSuggestionSchema),
  unmapped: z.array(z.string()),
  summary: z.string(),
})

// ============================================
// AUTO-MAP PROMPT
// ============================================

const AUTO_MAP_SYSTEM_PROMPT = `Je bent een AI-assistent voor Le Pain Quotidien die productmappings maakt tussen het Syrve POS-systeem en de HAVI leverancierscatalogus.

Je taak is om Syrve-producten te matchen met de juiste HAVI-producten op basis van naamovereenkomsten.

MATCHING REGELS:
1. Match op productnaam (bijv. "Baguette Tradition" -> "Baguette Tradition 250g")
2. Negeer kleine verschillen in spelling of hoofdletters
3. Let op eenheden en verpakkingsgroottes
4. Bij twijfel, geef een lagere confidence score
5. Als er geen goede match is, stel havi_id en havi_name in op null

CONFIDENCE SCORES:
- 90-100: Exacte of bijna exacte match
- 70-89: Zeer waarschijnlijke match (zelfde product, andere beschrijving)
- 50-69: Mogelijke match (vergelijkbaar product)
- 30-49: Onzekere match (controleer handmatig)
- 0-29: Geen betrouwbare match gevonden

Je MOET antwoorden met valid JSON in dit formaat:
{
  "suggestions": [
    {
      "syrve_id": "string",
      "syrve_name": "string",
      "havi_id": "string of null",
      "havi_name": "string of null",
      "confidence": number (0-100),
      "reason": "string (korte uitleg in het Nederlands)"
    }
  ],
  "unmapped": ["syrve_id1", "syrve_id2"],
  "summary": "string (korte samenvatting in het Nederlands)"
}`

// ============================================
// AUTO-MAP FUNCTION
// ============================================

export async function generateAutoMapSuggestions(
  syrveProducts: SyrveProductForMapping[],
  haviCatalog: HaviProductForMapping[]
): Promise<AutoMapResponse> {
  if (syrveProducts.length === 0) {
    return {
      suggestions: [],
      unmapped: [],
      summary: 'Geen Syrve-producten om te mappen.',
    }
  }

  if (haviCatalog.length === 0) {
    return {
      suggestions: syrveProducts.map(p => ({
        syrve_id: p.syrve_id,
        syrve_name: p.name,
        havi_id: null,
        havi_name: null,
        confidence: 0,
        reason: 'Geen HAVI-catalogus beschikbaar',
      })),
      unmapped: syrveProducts.map(p => p.syrve_id),
      summary: 'Geen HAVI-catalogus beschikbaar om te matchen.',
    }
  }

  // Prepare simplified data for the prompt
  const syrveData = syrveProducts.map(p => ({
    id: p.syrve_id,
    name: p.name,
    category: p.category,
  }))

  const haviData = haviCatalog.map(p => ({
    code: p.product_code,
    name: p.description,
    category: p.category,
    pack: p.pack_size,
  }))

  const userPrompt = `Match deze Syrve-producten met de HAVI-catalogus:

SYRVE PRODUCTEN:
${JSON.stringify(syrveData, null, 2)}

HAVI CATALOGUS:
${JSON.stringify(haviData, null, 2)}

Genereer mappings voor alle Syrve-producten.`

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: AUTO_MAP_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 4000,
      response_format: { type: 'json_object' },
    })

    const content = completion.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from Groq')
    }

    const parsed = JSON.parse(content)
    const validated = autoMapResponseSchema.parse(parsed)

    return validated as AutoMapResponse
  } catch (error) {
    console.error('Groq auto-map error:', error)
    return generateFallbackMappings(syrveProducts, haviCatalog)
  }
}

// ============================================
// FALLBACK MAPPING (Simple String Matching)
// ============================================

function generateFallbackMappings(
  syrveProducts: SyrveProductForMapping[],
  haviCatalog: HaviProductForMapping[]
): AutoMapResponse {
  const suggestions: MappingSuggestion[] = []
  const unmapped: string[] = []

  for (const syrveProduct of syrveProducts) {
    const syrveNameLower = syrveProduct.name.toLowerCase().trim()
    let bestMatch: { havi: HaviProductForMapping; score: number } | null = null

    for (const haviProduct of haviCatalog) {
      const haviNameLower = haviProduct.description.toLowerCase().trim()
      
      // Calculate similarity score
      const score = calculateSimilarity(syrveNameLower, haviNameLower)
      
      if (score > 0.4 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { havi: haviProduct, score }
      }
    }

    if (bestMatch && bestMatch.score >= 0.4) {
      const confidence = Math.round(bestMatch.score * 100)
      suggestions.push({
        syrve_id: syrveProduct.syrve_id,
        syrve_name: syrveProduct.name,
        havi_id: bestMatch.havi.product_code,
        havi_name: bestMatch.havi.description,
        confidence,
        reason: confidence >= 70 
          ? 'Goede naamovereenkomst gevonden'
          : 'Mogelijke match - controleer handmatig',
      })
    } else {
      suggestions.push({
        syrve_id: syrveProduct.syrve_id,
        syrve_name: syrveProduct.name,
        havi_id: null,
        havi_name: null,
        confidence: 0,
        reason: 'Geen overeenkomend product gevonden',
      })
      unmapped.push(syrveProduct.syrve_id)
    }
  }

  const mappedCount = suggestions.filter(s => s.havi_id !== null).length
  const summary = `${mappedCount} van ${syrveProducts.length} producten gematcht (fallback methode).`

  return { suggestions, unmapped, summary }
}

// Simple string similarity using Jaccard index on words
function calculateSimilarity(str1: string, str2: string): number {
  const words1 = new Set(str1.split(/\s+/).filter(w => w.length > 2))
  const words2 = new Set(str2.split(/\s+/).filter(w => w.length > 2))
  
  if (words1.size === 0 || words2.size === 0) return 0
  
  const arr1 = Array.from(words1)
  const arr2 = Array.from(words2)
  const intersection = new Set(arr1.filter(w => words2.has(w)))
  const union = new Set([...arr1, ...arr2])
  
  return intersection.size / union.size
}

// ============================================
// SINGLE PRODUCT SUGGESTION
// ============================================

export async function suggestSingleMapping(
  syrveProduct: SyrveProductForMapping,
  haviCatalog: HaviProductForMapping[]
): Promise<MappingSuggestion[]> {
  // Return top 5 suggestions for a single product
  const result = await generateAutoMapSuggestions([syrveProduct], haviCatalog)
  
  // If AI found a match, also include similar items from catalog
  const suggestions: MappingSuggestion[] = []
  
  if (result.suggestions.length > 0) {
    suggestions.push(result.suggestions[0])
  }

  // Add additional similar items from catalog using simple matching
  const syrveNameLower = syrveProduct.name.toLowerCase()
  const scoredItems = haviCatalog
    .map(havi => ({
      havi,
      score: calculateSimilarity(syrveNameLower, havi.description.toLowerCase()),
    }))
    .filter(item => item.score > 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)

  for (const item of scoredItems) {
    // Don't duplicate the AI suggestion
    if (suggestions.some(s => s.havi_id === item.havi.product_code)) continue
    
    suggestions.push({
      syrve_id: syrveProduct.syrve_id,
      syrve_name: syrveProduct.name,
      havi_id: item.havi.product_code,
      havi_name: item.havi.description,
      confidence: Math.round(item.score * 100),
      reason: 'Vergelijkbare naam',
    })
  }

  return suggestions.slice(0, 5)
}

