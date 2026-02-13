'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/supabase/queries'
import { searchProductImage } from '@/lib/ai/tavily'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createProductSchema = z.object({
  orgId: z.string().uuid(),
  name: z.string().min(1, 'Product name is required'),
  sku: z.string().optional().nullable(),
  category: z.string().default('Other'),
  stockActual: z.number().min(0).default(0),
  stockParMin: z.number().min(0).default(0),
})

const updateProductSchema = z.object({
  productId: z.string().uuid(),
  name: z.string().min(1).optional(),
  sku: z.string().optional().nullable(),
  stock_par_min: z.number().min(0).optional(),
  category: z.string().optional().nullable(),
  photo_url: z.string().url().optional().nullable(),
})

// ============================================
// CREATE PRODUCT
// ============================================

export async function createProduct(input: {
  orgId: string
  name: string
  sku?: string | null
  category?: string
  stockActual?: number
  stockParMin?: number
}): Promise<{ success: boolean; productId?: string; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    // Verify user belongs to this org
    if (profile.org_id !== input.orgId) {
      return { success: false, error: 'Unauthorized' }
    }

    const validated = createProductSchema.parse(input)
    const supabase = createClient()

    const { data: product, error: insertError } = await supabase
      .from('products')
      .insert({
        org_id: validated.orgId,
        name: validated.name,
        sku: validated.sku,
        category: validated.category,
        stock_actual: validated.stockActual,
        stock_par_min: validated.stockParMin,
      })
      .select('id')
      .single()

    if (insertError) {
      return { success: false, error: insertError.message }
    }

    revalidatePath('/')
    return { success: true, productId: product.id }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0].message }
    }
    return { success: false, error: 'Failed to create product' }
  }
}

// ============================================
// UPDATE PRODUCT
// ============================================

export async function updateProduct(
  productId: string,
  updates: {
    name?: string
    sku?: string | null
    stock_par_min?: number
    category?: string | null
    photo_url?: string | null
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const validated = updateProductSchema.parse({ productId, ...updates })
    const supabase = createClient()

    // Verify product belongs to user's org
    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('id')
      .eq('id', productId)
      .eq('org_id', profile.org_id)
      .single()

    if (fetchError || !product) {
      return { success: false, error: 'Product not found' }
    }

    // Update product
    const { error: updateError } = await supabase
      .from('products')
      .update({
        ...(validated.name && { name: validated.name }),
        ...(validated.sku !== undefined && { sku: validated.sku }),
        ...(validated.stock_par_min !== undefined && { stock_par_min: validated.stock_par_min }),
        ...(validated.category !== undefined && { category: validated.category }),
        ...(validated.photo_url !== undefined && { photo_url: validated.photo_url }),
      })
      .eq('id', productId)
      .eq('org_id', profile.org_id)

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    revalidatePath('/')
    return { success: true }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0].message }
    }
    return { success: false, error: 'Failed to update product' }
  }
}

// ============================================
// UPDATE PAR LEVEL
// ============================================

export async function updateParLevel(
  productId: string,
  parLevel: number
): Promise<{ success: boolean; error?: string }> {
  return updateProduct(productId, { stock_par_min: parLevel })
}

// ============================================
// UPDATE PHOTO URL
// ============================================

export async function updateProductPhoto(
  productId: string,
  photoUrl: string | null
): Promise<{ success: boolean; error?: string }> {
  return updateProduct(productId, { photo_url: photoUrl })
}

// ============================================
// AI PHOTO SEARCH
// ============================================

export async function findProductPhotoWithAI(
  productId: string,
  productName: string,
  category?: string | null
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Verify product belongs to user's org
    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('id')
      .eq('id', productId)
      .eq('org_id', profile.org_id)
      .single()

    if (fetchError || !product) {
      return { success: false, error: 'Product not found' }
    }

    // Search for image using Tavily
    const result = await searchProductImage(productName, category)

    if (!result.image_url) {
      return { success: false, error: 'No suitable image found' }
    }

    // Update product with found image
    const { error: updateError } = await supabase
      .from('products')
      .update({ photo_url: result.image_url })
      .eq('id', productId)
      .eq('org_id', profile.org_id)

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    revalidatePath('/')
    return { success: true, imageUrl: result.image_url }
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to find image' 
    }
  }
}

// ============================================
// DELETE PRODUCT
// ============================================

export async function deleteProduct(
  productId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('org_id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Failed to delete product' }
  }
}

