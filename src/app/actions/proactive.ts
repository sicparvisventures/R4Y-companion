'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile, getOrganization } from '@/lib/supabase/queries'
import { createSyrveClient, type SyrveConfig } from '@/lib/api/syrve'
import { 
  getProactiveInsights, 
  generateCartFromRecommendations,
  type ProactiveInsightsResponse,
  type CartItem 
} from '@/lib/ai/proactive'
import { revalidatePath } from 'next/cache'

// ============================================
// GET PROACTIVE INSIGHTS
// ============================================

export async function fetchProactiveInsights(location: string = 'Antwerpen'): Promise<{
  success: boolean
  data?: ProactiveInsightsResponse
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const organization = await getOrganization()
    if (!organization) {
      return { success: false, error: 'Organization not found' }
    }

    // Get products from Supabase
    const supabase = createClient()
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('*')
      .eq('org_id', profile.org_id)

    if (productsError) {
      return { success: false, error: productsError.message }
    }

    if (!products || products.length === 0) {
      return { 
        success: false, 
        error: 'No products found. Please sync from Syrve first.' 
      }
    }

    // Try to get sales history from Syrve
    let salesHistory = new Map<string, { totalSold: number; avgDailySales: number }>()
    
    const syrveConfig = organization.syrve_config as unknown as SyrveConfig | null
    if (syrveConfig?.apiLogin) {
      try {
        const syrveClient = createSyrveClient(syrveConfig)
        const { salesByProduct } = await syrveClient.getSalesHistory(7)
        salesHistory = salesByProduct
      } catch (error) {
        console.warn('Failed to get Syrve sales history, using estimates:', error)
        // Generate estimated sales based on stock patterns
        salesHistory = generateEstimatedSales(products)
      }
    } else {
      // No Syrve config, use estimated sales
      salesHistory = generateEstimatedSales(products)
    }

    // Generate proactive insights
    const insights = await getProactiveInsights(
      products,
      salesHistory,
      location,
      7
    )

    return { success: true, data: insights }
  } catch (error) {
    console.error('Proactive insights error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate insights',
    }
  }
}

// Generate estimated sales when Syrve data is unavailable
function generateEstimatedSales(products: Array<{
  id: string
  syrve_id: string | null
  stock_actual: number
  stock_par_min: number
  category: string | null
}>): Map<string, { totalSold: number; avgDailySales: number }> {
  const salesMap = new Map<string, { totalSold: number; avgDailySales: number }>()

  for (const product of products) {
    // Estimate daily sales based on category and par level
    let estimatedDailySales = 0
    
    const category = product.category?.toLowerCase() || ''
    if (category.includes('bakery') || category.includes('bread')) {
      // Bakery items have higher turnover
      estimatedDailySales = product.stock_par_min * 0.15
    } else if (category.includes('beverage') || category.includes('coffee')) {
      // Beverages have moderate turnover
      estimatedDailySales = product.stock_par_min * 0.12
    } else if (category.includes('ingredient')) {
      // Ingredients have lower turnover
      estimatedDailySales = product.stock_par_min * 0.08
    } else {
      // Default estimate
      estimatedDailySales = product.stock_par_min * 0.1
    }

    // Add some variance based on current stock vs par
    const stockRatio = product.stock_actual / (product.stock_par_min || 1)
    if (stockRatio < 0.5) {
      // Low stock might indicate high sales
      estimatedDailySales *= 1.3
    }

    const key = product.syrve_id || product.id
    salesMap.set(key, {
      totalSold: Math.round(estimatedDailySales * 7),
      avgDailySales: Math.round(estimatedDailySales * 10) / 10,
    })
  }

  return salesMap
}

// ============================================
// ACCEPT RECOMMENDATIONS (ADD TO CART)
// ============================================

export async function acceptRecommendations(
  recommendations: Array<{
    productId: string
    productName: string
    sku: string | null
    suggestedQuantity: number
  }>
): Promise<{
  success: boolean
  cartItems?: CartItem[]
  orderId?: string
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Get products to include havi_id
    const productIds = recommendations.map(r => r.productId)
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, havi_id')
      .in('id', productIds)

    if (productsError) {
      return { success: false, error: productsError.message }
    }

    type ProductHavi = { id: string; havi_id: string | null }
    const productMap = new Map((products as ProductHavi[] || []).map((p: ProductHavi) => [p.id, p]))

    // Generate cart items
    const cartItems: CartItem[] = recommendations.map(r => ({
      productId: r.productId,
      productName: r.productName,
      sku: r.sku,
      haviId: productMap.get(r.productId)?.havi_id || null,
      quantity: r.suggestedQuantity,
    }))

    // Save as draft order
    const { data: existingDraft } = await supabase
      .from('orders')
      .select('id')
      .eq('org_id', profile.org_id)
      .eq('status', 'draft')
      .single()

    let orderId: string

    if (existingDraft) {
      // Update existing draft
      const { error: updateError } = await supabase
        .from('orders')
        .update({ items: cartItems })
        .eq('id', existingDraft.id)

      if (updateError) {
        return { success: false, error: updateError.message }
      }
      orderId = existingDraft.id
    } else {
      // Create new draft
      const { data: newOrder, error: insertError } = await supabase
        .from('orders')
        .insert({
          org_id: profile.org_id,
          status: 'draft' as const,
          items: cartItems,
          created_by: profile.id,
        })
        .select('id')
        .single()

      if (insertError) {
        return { success: false, error: insertError.message }
      }
      orderId = newOrder.id
    }

    revalidatePath('/order')

    return {
      success: true,
      cartItems,
      orderId,
    }
  } catch (error) {
    console.error('Accept recommendations error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to accept recommendations',
    }
  }
}


