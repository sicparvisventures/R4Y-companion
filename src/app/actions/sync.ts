'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile, getOrganization } from '@/lib/supabase/queries'
import { createSyrveClient, type SyrveConfig } from '@/lib/api/syrve'
import { searchProductImage } from '@/lib/ai/tavily'
import { revalidatePath } from 'next/cache'

// ============================================
// SYNC PRODUCTS FROM SYRVE
// ============================================

export async function syncFromSyrve(): Promise<{
  success: boolean
  productsCreated?: number
  productsUpdated?: number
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

    const syrveConfig = organization.syrve_config as unknown as SyrveConfig | null
    if (!syrveConfig?.apiLogin) {
      return { success: false, error: 'Syrve is not configured. Please add your Syrve API credentials in Settings.' }
    }

    const syrveClient = createSyrveClient(syrveConfig)
    const supabase = createClient()

    // Get nomenclature from Syrve
    const nomenclature = await syrveClient.getNomenclature()
    
    if (!nomenclature.products || nomenclature.products.length === 0) {
      return { success: false, error: 'No products found in Syrve' }
    }

    // Get existing products
    const { data: existingProducts } = await supabase
      .from('products')
      .select('id, syrve_id')
      .eq('org_id', profile.org_id)

    type ExistingProduct = { id: string; syrve_id: string | null }
    const existingSyrveIds = new Set((existingProducts as ExistingProduct[] || []).map((p: ExistingProduct) => p.syrve_id).filter(Boolean))

    let productsCreated = 0
    let productsUpdated = 0

    // Process products
    for (const syrveProduct of nomenclature.products) {
      const productData = {
        org_id: profile.org_id,
        name: syrveProduct.name,
        sku: syrveProduct.code || syrveProduct.id,
        category: syrveProduct.productGroupId || 'Uncategorized',
        syrve_id: syrveProduct.id,
        stock_actual: 0, // Will be updated separately
        stock_par_min: 10, // Default par level
      }

      if (existingSyrveIds.has(syrveProduct.id)) {
        // Update existing product
        const { error } = await supabase
          .from('products')
          .update({
            name: productData.name,
            sku: productData.sku,
            category: productData.category,
          })
          .eq('org_id', profile.org_id)
          .eq('syrve_id', syrveProduct.id)

        if (!error) productsUpdated++
      } else {
        // Create new product
        const { error } = await supabase
          .from('products')
          .insert(productData)

        if (!error) productsCreated++
      }
    }

    revalidatePath('/')
    return { success: true, productsCreated, productsUpdated }
  } catch (error) {
    console.error('Syrve sync error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to sync with Syrve',
    }
  }
}

// ============================================
// REFRESH STOCK LEVELS FROM SYRVE
// ============================================

export async function refreshStockFromSyrve(): Promise<{
  success: boolean
  productsUpdated?: number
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

    const syrveConfig = organization.syrve_config as unknown as SyrveConfig | null
    if (!syrveConfig?.apiLogin) {
      return { success: false, error: 'Syrve is not configured' }
    }

    const syrveClient = createSyrveClient(syrveConfig)
    const supabase = createClient()

    // Get stock levels from Syrve
    const stockData = await syrveClient.getStock()
    
    if (!stockData || stockData.length === 0) {
      return { success: true, productsUpdated: 0 }
    }

    let productsUpdated = 0

    // Update stock levels
    for (const item of stockData) {
      const { error } = await supabase
        .from('products')
        .update({ stock_actual: item.amount || 0 })
        .eq('org_id', profile.org_id)
        .eq('syrve_id', item.productId)

      if (!error) productsUpdated++
    }

    revalidatePath('/')
    return { success: true, productsUpdated }
  } catch (error) {
    console.error('Stock refresh error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to refresh stock',
    }
  }
}

// ============================================
// TEST SYRVE CONNECTION
// ============================================

export async function testSyrveConnection(configOrLogin: SyrveConfig | string): Promise<{
  success: boolean
  organizations?: Array<{ id: string; name: string }>
  error?: string
}> {
  try {
    const config: SyrveConfig = typeof configOrLogin === 'string' 
      ? { apiLogin: configOrLogin }
      : configOrLogin
    const syrveClient = createSyrveClient(config)
    const organizations = await syrveClient.getOrganizations()
    return { 
      success: true,
      organizations: organizations.map(org => ({ id: org.id, name: org.name }))
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    }
  }
}

// ============================================
// SAVE SYRVE CONFIG
// ============================================

export async function saveSyrveConfig(config: SyrveConfig): Promise<{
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
      .from('organizations')
      .update({ syrve_config: config })
      .eq('id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save config',
    }
  }
}

// ============================================
// ENRICH PRODUCT IMAGES WITH AI
// ============================================

export async function enrichProductImages(): Promise<{
  success: boolean
  imagesFound?: number
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Get products without images
    const { data: products, error: fetchError } = await supabase
      .from('products')
      .select('id, name, category')
      .eq('org_id', profile.org_id)
      .is('photo_url', null)
      .limit(10) // Process in batches

    if (fetchError) {
      return { success: false, error: fetchError.message }
    }

    if (!products || products.length === 0) {
      return { success: true, imagesFound: 0 }
    }

    let imagesFound = 0

    for (const product of products) {
      try {
        const result = await searchProductImage(product.name, product.category)
        
        if (result.image_url) {
          const { error: updateError } = await supabase
            .from('products')
            .update({ photo_url: result.image_url })
            .eq('id', product.id)
            .eq('org_id', profile.org_id)

          if (!updateError) imagesFound++
        }
      } catch {
        // Continue with next product
      }
    }

    revalidatePath('/')
    return { success: true, imagesFound }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to enrich images',
    }
  }
}
