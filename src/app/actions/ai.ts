'use server'

import { generateSmartOrder, generateInsights, parseVoiceCommand, analyzeEventsForParAdjustment } from '@/lib/ai/groq'
import { searchProductImage, searchProductImages, searchLocalEvents } from '@/lib/ai/tavily'
import { getProducts } from '@/lib/supabase/queries'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { 
  SmartOrderResponse, 
  InsightsResponse, 
  ProductImageSearchResult,
  VoiceCommandResult,
  EventAnalysisResponse,
} from '@/lib/ai/types'

// ============================================
// SMART ORDER ACTIONS
// ============================================

export async function getSmartOrderSuggestions(): Promise<{
  success: boolean
  data?: SmartOrderResponse
  error?: string
}> {
  try {
    const products = await getProducts()
    
    if (products.length === 0) {
      return {
        success: true,
        data: {
          suggestions: [],
          summary: 'No products in inventory. Add products to get smart ordering suggestions.',
          total_items: 0,
          estimated_urgency: 'low',
        },
      }
    }

    const suggestions = await generateSmartOrder(products)
    
    return {
      success: true,
      data: suggestions,
    }
  } catch (error) {
    console.error('Smart order error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate smart order',
    }
  }
}

// ============================================
// INSIGHTS ACTIONS
// ============================================

export async function getInventoryInsights(): Promise<{
  success: boolean
  data?: InsightsResponse
  error?: string
}> {
  try {
    const products = await getProducts()
    
    if (products.length === 0) {
      return {
        success: true,
        data: {
          insights: [],
          overall_summary: 'No products in inventory. Add products to get AI-powered insights.',
          recommendations: ['Start by adding products to your inventory'],
          health_score: 0,
        },
      }
    }

    const insights = await generateInsights(products)
    
    return {
      success: true,
      data: insights,
    }
  } catch (error) {
    console.error('Insights error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate insights',
    }
  }
}

// ============================================
// IMAGE SEARCH ACTIONS
// ============================================

export async function findProductImage(
  productId: string,
  productName: string,
  category?: string | null
): Promise<{
  success: boolean
  data?: ProductImageSearchResult
  error?: string
}> {
  try {
    const result = await searchProductImage(productName, category)
    
    if (result.image_url) {
      // Update the product in the database
      const supabase = createClient()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: updateError } = await (supabase
        .from('products') as any)
        .update({ photo_url: result.image_url })
        .eq('id', productId)

      if (updateError) {
        console.error('Failed to update product image:', updateError)
      } else {
        revalidatePath('/')
      }
    }

    return {
      success: true,
      data: {
        ...result,
        product_id: productId,
      },
    }
  } catch (error) {
    console.error('Image search error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to find product image',
    }
  }
}

export async function findMissingProductImages(): Promise<{
  success: boolean
  data?: ProductImageSearchResult[]
  error?: string
}> {
  try {
    const products = await getProducts()
    
    // Filter products without images
    const productsWithoutImages = products.filter(p => !p.photo_url)
    
    if (productsWithoutImages.length === 0) {
      return {
        success: true,
        data: [],
      }
    }

    const results = await searchProductImages(
      productsWithoutImages.map(p => ({
        id: p.id,
        name: p.name,
        category: p.category,
      }))
    )

    // Update products with found images
    const supabase = createClient()
    for (const result of results) {
      if (result.image_url) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase
          .from('products') as any)
          .update({ photo_url: result.image_url })
          .eq('id', result.product_id)
      }
    }

    revalidatePath('/')

    return {
      success: true,
      data: results,
    }
  } catch (error) {
    console.error('Batch image search error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to find product images',
    }
  }
}

// ============================================
// APPLY PAR LEVEL SUGGESTION
// ============================================

export async function applyParLevelSuggestion(
  productId: string,
  newParLevel: number
): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const supabase = createClient()
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase
      .from('products') as any)
      .update({ stock_par_min: newParLevel })
      .eq('id', productId)

    if (error) {
      throw error
    }

    revalidatePath('/')
    revalidatePath('/insights')

    return { success: true }
  } catch (error) {
    console.error('Apply par level error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update par level',
    }
  }
}

// ============================================
// VOICE COMMAND ACTIONS
// ============================================

export async function processVoiceCommand(
  transcript: string
): Promise<{
  success: boolean
  data?: VoiceCommandResult
  error?: string
}> {
  try {
    const products = await getProducts()
    
    if (products.length === 0) {
      return {
        success: false,
        error: 'No products in inventory',
      }
    }

    // Parse the voice command
    const result = await parseVoiceCommand(
      transcript,
      products.map(p => ({ id: p.id, name: p.name }))
    )

    if (!result.success || !result.product_id || result.value === null) {
      return {
        success: false,
        data: result,
        error: result.error || 'Could not understand command',
      }
    }

    // Execute the database update
    const supabase = createClient()
    const updateField = result.field === 'stock_actual' ? 'stock_actual' : 'stock_par_min'
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: updateError } = await (supabase
      .from('products') as any)
      .update({ [updateField]: result.value })
      .eq('id', result.product_id)

    if (updateError) {
      return {
        success: false,
        data: result,
        error: updateError.message,
      }
    }

    revalidatePath('/')

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    console.error('Voice command error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to process voice command',
    }
  }
}

// ============================================
// EVENT ANALYSIS ACTIONS
// ============================================

export async function analyzeLocalEvents(
  city: string = 'Antwerpen',
  daysAhead: number = 7
): Promise<{
  success: boolean
  data?: EventAnalysisResponse
  error?: string
}> {
  try {
    // Search for local events
    const { events } = await searchLocalEvents(city, daysAhead)
    
    // Analyze events with Groq
    const analysis = await analyzeEventsForParAdjustment(events, city)
    
    return {
      success: true,
      data: analysis,
    }
  } catch (error) {
    console.error('Event analysis error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to analyze local events',
    }
  }
}

export async function applyEventParAdjustment(
  increasePercentage: number
): Promise<{
  success: boolean
  productsUpdated?: number
  error?: string
}> {
  try {
    const supabase = createClient()
    const products = await getProducts()
    
    if (products.length === 0) {
      return { success: true, productsUpdated: 0 }
    }

    // Calculate new par levels
    const updates = products.map(p => ({
      id: p.id,
      stock_par_min: Math.ceil(p.stock_par_min * (1 + increasePercentage / 100)),
    }))

    // Update all products
    let updatedCount = 0
    for (const update of updates) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase
        .from('products') as any)
        .update({ stock_par_min: update.stock_par_min })
        .eq('id', update.id)
      
      if (!error) updatedCount++
    }

    revalidatePath('/')
    revalidatePath('/insights')

    return {
      success: true,
      productsUpdated: updatedCount,
    }
  } catch (error) {
    console.error('Apply event adjustment error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to apply par adjustment',
    }
  }
}

