'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/supabase/queries'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(50),
  description: z.string().max(200).optional(),
  sort_order: z.number().optional(),
})

const updateCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(50).optional(),
  description: z.string().max(200).optional(),
  sort_order: z.number().optional(),
})

// ============================================
// GET CATEGORIES
// ============================================

export async function getCategories(): Promise<{
  success: boolean
  data?: { id: string; name: string; description: string | null; sort_order: number }[]
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()
    
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, description, sort_order')
      .eq('org_id', profile.org_id)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      // Table might not exist yet - return empty array
      if (error.code === '42P01') {
        return { success: true, data: [] }
      }
      return { success: false, error: error.message }
    }

    return { success: true, data: data || [] }
  } catch (error) {
    return { success: false, error: 'Failed to fetch categories' }
  }
}

// ============================================
// CREATE CATEGORY
// ============================================

export async function createCategory(
  input: z.infer<typeof createCategorySchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const validated = createCategorySchema.parse(input)
    const supabase = createClient()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from('categories').insert as any)({
      org_id: profile.org_id,
      name: validated.name,
      description: validated.description,
      sort_order: validated.sort_order || 0,
    })

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'Category already exists' }
      }
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0].message }
    }
    return { success: false, error: 'Failed to create category' }
  }
}

// ============================================
// UPDATE CATEGORY
// ============================================

export async function updateCategory(
  input: z.infer<typeof updateCategorySchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const validated = updateCategorySchema.parse(input)
    const supabase = createClient()

    const updates: Record<string, unknown> = {}
    if (validated.name !== undefined) updates.name = validated.name
    if (validated.description !== undefined) updates.description = validated.description
    if (validated.sort_order !== undefined) updates.sort_order = validated.sort_order

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from('categories').update as any)(updates)
      .eq('id', validated.id)
      .eq('org_id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0].message }
    }
    return { success: false, error: 'Failed to update category' }
  }
}

// ============================================
// DELETE CATEGORY
// ============================================

export async function deleteCategory(
  categoryId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', categoryId)
      .eq('org_id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Failed to delete category' }
  }
}

// ============================================
// GET UNIQUE CATEGORIES FROM PRODUCTS
// ============================================

export async function getProductCategories(): Promise<{
  success: boolean
  data?: string[]
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()
    
    const { data, error } = await supabase
      .from('products')
      .select('category')
      .eq('org_id', profile.org_id)
      .not('category', 'is', null)

    if (error) {
      return { success: false, error: error.message }
    }

    // Get unique categories
    const categories = Array.from(
      new Set(data?.map(p => p.category).filter(Boolean) as string[])
    ).sort()

    return { success: true, data: categories }
  } catch (error) {
    return { success: false, error: 'Failed to fetch categories' }
  }
}

