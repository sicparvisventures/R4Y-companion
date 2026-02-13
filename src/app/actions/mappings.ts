'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile, getOrganization } from '@/lib/supabase/queries'
import { createHaviClient } from '@/lib/adapters/havi/client'
import type { HaviConfig, HaviProduct } from '@/lib/adapters/havi/types'
import { generateAutoMapSuggestions, suggestSingleMapping } from '@/lib/ai/mapping'
import type { ProductMapping, HaviCatalogItem, Product } from '@/lib/supabase/types'

// ============================================
// GET MAPPINGS
// ============================================

export async function getProductMappings(): Promise<{
  success: boolean
  data?: ProductMapping[]
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()
    const { data, error } = await supabase
      .from('product_mappings')
      .select('*')
      .eq('org_id', profile.org_id)
      .order('syrve_name', { ascending: true })

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, data: data || [] }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get mappings',
    }
  }
}

// ============================================
// GET UNMAPPED PRODUCTS
// ============================================

export async function getUnmappedProducts(): Promise<{
  success: boolean
  data?: Array<{
    id: string
    syrve_id: string
    name: string
    sku: string | null
    category: string | null
  }>
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Get all products with syrve_id
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, syrve_id, name, sku, category')
      .eq('org_id', profile.org_id)
      .not('syrve_id', 'is', null)

    if (productsError) {
      return { success: false, error: productsError.message }
    }

    // Get existing mappings
    const { data: mappings, error: mappingsError } = await supabase
      .from('product_mappings')
      .select('syrve_id')
      .eq('org_id', profile.org_id)

    if (mappingsError) {
      return { success: false, error: mappingsError.message }
    }

    const mappedSyrveIds = new Set(mappings?.map((m: { syrve_id: string }) => m.syrve_id) || [])

    // Filter to unmapped products
    type ProductWithSyrve = { id: string; syrve_id: string | null; name: string; sku: string | null; category: string | null }
    const unmapped = (products as ProductWithSyrve[] || [])
      .filter((p: ProductWithSyrve) => p.syrve_id && !mappedSyrveIds.has(p.syrve_id))
      .map((p: ProductWithSyrve) => ({
        id: p.id,
        syrve_id: p.syrve_id!,
        name: p.name,
        sku: p.sku,
        category: p.category,
      }))

    return { success: true, data: unmapped }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get unmapped products',
    }
  }
}

// ============================================
// GET HAVI CATALOG
// ============================================

export async function getHaviCatalog(forceRefresh = false): Promise<{
  success: boolean
  data?: HaviCatalogItem[]
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const { data: cached } = await supabase
        .from('havi_catalog_cache')
        .select('*')
        .eq('org_id', profile.org_id)
        .gte('cached_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) // 24h cache

      if (cached && cached.length > 0) {
        return { success: true, data: cached }
      }
    }

    // Fetch from HAVI API
    const organization = await getOrganization()
    const haviConfig = organization?.havi_config as unknown as HaviConfig | null

    if (!haviConfig?.apiKey || !haviConfig?.customerCode) {
      return { success: false, error: 'HAVI not configured' }
    }

    const client = createHaviClient({
      apiUrl: haviConfig.apiUrl || 'https://api.havi.com',
      apiKey: haviConfig.apiKey,
      customerCode: haviConfig.customerCode,
    }, process.env.NODE_ENV === 'development')

    const response = await client.getProductCatalog({
      customerCode: haviConfig.customerCode,
    })

    if (!response.success || !response.products) {
      return { success: false, error: 'Failed to fetch HAVI catalog' }
    }

    // Cache the results
    const cacheItems = response.products.map(p => ({
      org_id: profile.org_id!,
      product_code: p.productCode,
      description: p.description,
      category: p.category,
      unit_of_measure: p.unitOfMeasure,
      pack_size: p.packSize,
      unit_price: p.unitPrice,
      currency: p.currency,
      minimum_order_quantity: p.minimumOrderQuantity,
      available: p.available,
      lead_time_days: p.leadTimeDays,
      image_url: p.imageUrl,
    }))

    // Clear old cache and insert new
    await supabase
      .from('havi_catalog_cache')
      .delete()
      .eq('org_id', profile.org_id)

    if (cacheItems.length > 0) {
      await supabase.from('havi_catalog_cache').insert(cacheItems)
    }

    // Fetch the cached items (to get proper types)
    const { data: newCache } = await supabase
      .from('havi_catalog_cache')
      .select('*')
      .eq('org_id', profile.org_id)

    return { success: true, data: newCache || [] }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get HAVI catalog',
    }
  }
}

// ============================================
// AUTO-MAP PRODUCTS
// ============================================

export async function autoMapProducts(): Promise<{
  success: boolean
  mapped?: number
  suggestions?: Array<{
    syrve_id: string
    syrve_name: string
    havi_id: string | null
    havi_name: string | null
    confidence: number
  }>
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get unmapped products
    const unmappedResult = await getUnmappedProducts()
    if (!unmappedResult.success || !unmappedResult.data) {
      return { success: false, error: unmappedResult.error || 'No products to map' }
    }

    if (unmappedResult.data.length === 0) {
      return { success: true, mapped: 0, suggestions: [] }
    }

    // Get HAVI catalog
    const catalogResult = await getHaviCatalog()
    if (!catalogResult.success || !catalogResult.data) {
      return { success: false, error: catalogResult.error || 'HAVI catalog not available' }
    }

    // Generate AI suggestions
    const syrveProducts = unmappedResult.data.map(p => ({
      syrve_id: p.syrve_id,
      name: p.name,
      sku: p.sku,
      category: p.category,
    }))

    const haviProducts = catalogResult.data.map(p => ({
      product_code: p.product_code,
      description: p.description,
      category: p.category,
      unit_of_measure: p.unit_of_measure,
      pack_size: p.pack_size,
      unit_price: p.unit_price,
    }))

    const aiResult = await generateAutoMapSuggestions(syrveProducts, haviProducts)

    // Save high-confidence mappings (>= 70%)
    const supabase = createClient()
    let mappedCount = 0

    for (const suggestion of aiResult.suggestions) {
      const mappingData = {
        org_id: profile.org_id!,
        syrve_id: suggestion.syrve_id,
        syrve_name: suggestion.syrve_name,
        havi_id: suggestion.havi_id,
        havi_name: suggestion.havi_name,
        confidence_score: suggestion.confidence,
        is_confirmed: suggestion.confidence >= 90, // Auto-confirm very high confidence
      }

      // Find HAVI details if matched
      if (suggestion.havi_id) {
        const haviItem = catalogResult.data.find(h => h.product_code === suggestion.havi_id)
        if (haviItem) {
          Object.assign(mappingData, {
            havi_unit_of_measure: haviItem.unit_of_measure,
            havi_pack_size: haviItem.pack_size,
            havi_unit_price: haviItem.unit_price,
          })
        }
      }

      const { error } = await supabase
        .from('product_mappings')
        .upsert(mappingData, { onConflict: 'org_id,syrve_id' })

      if (!error && suggestion.havi_id) {
        mappedCount++
      }
    }

    revalidatePath('/settings')

    return {
      success: true,
      mapped: mappedCount,
      suggestions: aiResult.suggestions.map(s => ({
        syrve_id: s.syrve_id,
        syrve_name: s.syrve_name,
        havi_id: s.havi_id,
        havi_name: s.havi_name,
        confidence: s.confidence,
      })),
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Auto-map failed',
    }
  }
}

// ============================================
// UPDATE SINGLE MAPPING
// ============================================

export async function updateMapping(
  syrveId: string,
  haviId: string | null,
  haviName: string | null
): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Get HAVI details if provided
    let haviDetails: Partial<ProductMapping> = {}
    if (haviId) {
      const { data: haviItem } = await supabase
        .from('havi_catalog_cache')
        .select('*')
        .eq('org_id', profile.org_id)
        .eq('product_code', haviId)
        .single()

      if (haviItem) {
        haviDetails = {
          havi_unit_of_measure: haviItem.unit_of_measure,
          havi_pack_size: haviItem.pack_size,
          havi_unit_price: haviItem.unit_price,
        }
      }
    }

    const { error } = await supabase
      .from('product_mappings')
      .update({
        havi_id: haviId,
        havi_name: haviName,
        ...haviDetails,
        confidence_score: 100, // Manual selection = 100% confidence
        is_confirmed: true,
      })
      .eq('org_id', profile.org_id)
      .eq('syrve_id', syrveId)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Update failed',
    }
  }
}

// ============================================
// CONFIRM MAPPING
// ============================================

export async function confirmMapping(syrveId: string): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()
    const { error } = await supabase
      .from('product_mappings')
      .update({ is_confirmed: true })
      .eq('org_id', profile.org_id)
      .eq('syrve_id', syrveId)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Confirm failed',
    }
  }
}

// ============================================
// DELETE MAPPING
// ============================================

export async function deleteMapping(syrveId: string): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()
    const { error } = await supabase
      .from('product_mappings')
      .delete()
      .eq('org_id', profile.org_id)
      .eq('syrve_id', syrveId)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Delete failed',
    }
  }
}

// ============================================
// GET HAVI ID FOR PRODUCT
// ============================================

export async function getHaviIdForProduct(productId: string): Promise<string | null> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) return null

    const supabase = createClient()

    // First get the product's syrve_id
    const { data: product } = await supabase
      .from('products')
      .select('syrve_id, havi_id')
      .eq('id', productId)
      .eq('org_id', profile.org_id)
      .single()

    if (!product) return null

    // If product has direct havi_id, use that
    if (product.havi_id) return product.havi_id

    // Otherwise, look up in mappings
    if (product.syrve_id) {
      const { data: mapping } = await supabase
        .from('product_mappings')
        .select('havi_id')
        .eq('org_id', profile.org_id)
        .eq('syrve_id', product.syrve_id)
        .eq('is_confirmed', true)
        .single()

      return mapping?.havi_id || null
    }

    return null
  } catch {
    return null
  }
}

// ============================================
// GET MAPPINGS FOR ORDER
// ============================================

export async function getMappingsForOrder(
  items: Array<{ productId: string; productName: string; quantity: number }>
): Promise<{
  success: boolean
  data?: Array<{
    productId: string
    productName: string
    quantity: number
    haviId: string | null
    haviName: string | null
    isMapped: boolean
  }>
  unmappedCount?: number
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Get all products
    const productIds = items.map(i => i.productId)
    const { data: products } = await supabase
      .from('products')
      .select('id, syrve_id, havi_id')
      .in('id', productIds)
      .eq('org_id', profile.org_id)

    type ProductForMapping = { id: string; syrve_id: string | null; havi_id: string | null }
    const productMap = new Map((products as ProductForMapping[] || []).map((p: ProductForMapping) => [p.id, p]))

    // Get syrve_ids for mapping lookup
    const syrveIds = (products as ProductForMapping[] || []).filter((p: ProductForMapping) => p.syrve_id).map((p: ProductForMapping) => p.syrve_id!) || []

    // Get mappings
    const { data: mappings } = await supabase
      .from('product_mappings')
      .select('syrve_id, havi_id, havi_name')
      .eq('org_id', profile.org_id)
      .in('syrve_id', syrveIds)
      .eq('is_confirmed', true)

    type MappingResult = { syrve_id: string; havi_id: string; havi_name: string | null }
    const mappingMap = new Map((mappings as MappingResult[] || []).map((m: MappingResult) => [m.syrve_id, m]))

    // Build result
    const result = items.map(item => {
      const product = productMap.get(item.productId)
      let haviId: string | null = null
      let haviName: string | null = null

      // Check direct havi_id first
      if (product?.havi_id) {
        haviId = product.havi_id
      }
      // Then check mappings
      else if (product?.syrve_id) {
        const mapping = mappingMap.get(product.syrve_id)
        if (mapping) {
          haviId = mapping.havi_id
          haviName = mapping.havi_name
        }
      }

      return {
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        haviId,
        haviName,
        isMapped: haviId !== null,
      }
    })

    const unmappedCount = result.filter(r => !r.isMapped).length

    return { success: true, data: result, unmappedCount }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get mappings',
    }
  }
}

