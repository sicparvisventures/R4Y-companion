'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile, getOrganization } from '@/lib/supabase/queries'
import { createHaviClient, formatOrderForHavi, type HaviConfig } from '@/lib/api/havi'
import { revalidatePath } from 'next/cache'

// ============================================
// TYPES
// ============================================

export interface CartItem {
  productId: string
  name: string
  sku: string | null
  havi_id: string | null
  quantity: number
}

export interface OrderResult {
  success: boolean
  orderId?: string
  orderNumber?: string
  error?: string
}

// ============================================
// ORDER ACTIONS
// ============================================

export async function submitOrderToHavi(
  items: CartItem[],
  deliveryDate: Date
): Promise<OrderResult> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const organization = await getOrganization()
    if (!organization) {
      return { success: false, error: 'Organization not found' }
    }

    const haviConfig = organization.havi_config as unknown as HaviConfig | null
    if (!haviConfig?.apiKey || !haviConfig?.customerCode) {
      return { success: false, error: 'HAVI API not configured. Please add your credentials in Settings.' }
    }

    // Format order for HAVI
    const orderItems = items.map(item => ({
      havi_id: item.havi_id,
      sku: item.sku,
      quantity: item.quantity,
    }))

    const orderRequest = formatOrderForHavi(orderItems, deliveryDate)

    // Validate order
    const haviClient = createHaviClient(haviConfig)
    const validation = haviClient.validateOrder(orderRequest.items)

    if (!validation.valid) {
      return { success: false, error: validation.errors.join(', ') }
    }

    // Submit to HAVI
    const response = await haviClient.submitOrder(orderRequest)

    if (!response.success) {
      return { success: false, error: response.message || 'Order submission failed' }
    }

    // Save order to database
    const supabase = createClient()
    const { error: dbError } = await supabase
      .from('orders')
      .insert({
        org_id: profile.org_id,
        status: 'sent',
        external_ref: response.orderNumber,
        items: items,
        created_by: profile.id,
      })

    if (dbError) {
      console.error('Failed to save order to database:', dbError)
      // Don't fail the order, it was already submitted to HAVI
    }

    revalidatePath('/order')
    revalidatePath('/')

    return {
      success: true,
      orderId: response.orderId,
      orderNumber: response.orderNumber,
    }
  } catch (error) {
    console.error('Order submission error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to submit order',
    }
  }
}

export async function getOrderHistory(): Promise<{
  orders: Array<{
    id: string
    status: string
    external_ref: string | null
    items: CartItem[]
    created_at: string
  }>
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { orders: [], error: 'Not authenticated' }
    }

    const supabase = createClient()
    const { data, error } = await supabase
      .from('orders')
      .select('id, status, external_ref, items, created_at')
      .eq('org_id', profile.org_id)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      return { orders: [], error: error.message }
    }

    type OrderRow = { id: string; status: string; external_ref: string | null; items: unknown; created_at: string }
    return {
      orders: (data as OrderRow[] || []).map((order: OrderRow) => ({
        ...order,
        items: (order.items as CartItem[]) || [],
      })),
    }
  } catch (error) {
    return {
      orders: [],
      error: error instanceof Error ? error.message : 'Failed to fetch orders',
    }
  }
}

export async function saveDraftOrder(items: CartItem[]): Promise<{
  success: boolean
  orderId?: string
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    // Check for existing draft
    const { data: existingDraft } = await supabase
      .from('orders')
      .select('id')
      .eq('org_id', profile.org_id)
      .eq('status', 'draft')
      .single()

    if (existingDraft) {
      // Update existing draft
      const { error } = await supabase
        .from('orders')
        .update({ items })
        .eq('id', existingDraft.id)

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true, orderId: existingDraft.id }
    } else {
      // Create new draft
      const { data, error } = await supabase
        .from('orders')
        .insert({
          org_id: profile.org_id,
          status: 'draft',
          items,
          created_by: profile.id,
        })
        .select('id')
        .single()

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true, orderId: data.id }
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save draft',
    }
  }
}

export async function getDraftOrder(): Promise<{
  items: CartItem[]
  orderId?: string
  error?: string
}> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { items: [], error: 'Not authenticated' }
    }

    const supabase = createClient()
    const { data, error } = await supabase
      .from('orders')
      .select('id, items')
      .eq('org_id', profile.org_id)
      .eq('status', 'draft')
      .single()

    if (error && error.code !== 'PGRST116') { // Not found is OK
      return { items: [], error: error.message }
    }

    return {
      items: (data?.items as CartItem[]) || [],
      orderId: data?.id,
    }
  } catch (error) {
    return {
      items: [],
      error: error instanceof Error ? error.message : 'Failed to fetch draft',
    }
  }
}

// ============================================
// HAVI CONFIGURATION
// ============================================

export async function saveHaviConfig(config: {
  apiKey: string
  customerCode: string
  endpoint?: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    const supabase = createClient()

    const { error } = await supabase
      .from('organizations')
      .update({
        havi_config: config,
      })
      .eq('id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save configuration',
    }
  }
}

