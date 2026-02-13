import { createClient } from './server'
import type { Organization, Profile, Product, Order, Invitation } from './types'

// ============================================
// USER & PROFILE QUERIES
// ============================================

export async function getCurrentUser() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return null

  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return data
}

export async function getOrganization(): Promise<Organization | null> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return null

  const { data } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', profile.org_id)
    .single()

  return data
}

// ============================================
// TEAM QUERIES (filtered by org_id)
// ============================================

export async function getTeamMembers(): Promise<Profile[]> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return []

  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('org_id', profile.org_id)
    .order('created_at', { ascending: true })

  return data || []
}

export async function getPendingInvitations(): Promise<Invitation[]> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return []

  const { data } = await supabase
    .from('invitations')
    .select('*')
    .eq('org_id', profile.org_id)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  return data || []
}

// ============================================
// PRODUCT QUERIES (filtered by org_id)
// ============================================

export async function getProducts(): Promise<Product[]> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return []

  const { data } = await supabase
    .from('products')
    .select('*')
    .eq('org_id', profile.org_id)
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  return data || []
}

export async function getProductsByCategory(): Promise<Record<string, Product[]>> {
  const products = await getProducts()
  
  return products.reduce((acc, product) => {
    const category = product.category || 'Uncategorized'
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push(product)
    return acc
  }, {} as Record<string, Product[]>)
}

export async function getProductById(id: string): Promise<Product | null> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return null

  const { data } = await supabase
    .from('products')
    .select('*')
    .eq('id', id)
    .eq('org_id', profile.org_id)
    .single()

  return data
}

export async function getLowStockProducts(): Promise<Product[]> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return []

  const { data } = await supabase
    .from('products')
    .select('*')
    .eq('org_id', profile.org_id)
    .lt('stock_actual', supabase.rpc('stock_par_min'))

  // Filter in JS since we can't easily compare columns in Supabase
  const products = await getProducts()
  return products.filter(p => p.stock_actual < p.stock_par_min)
}

// ============================================
// ORDER QUERIES (filtered by org_id)
// ============================================

export async function getOrders(): Promise<Order[]> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return []

  const { data } = await supabase
    .from('orders')
    .select('*')
    .eq('org_id', profile.org_id)
    .order('created_at', { ascending: false })

  return data || []
}

export async function getOrderById(id: string): Promise<Order | null> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return null

  const { data } = await supabase
    .from('orders')
    .select('*')
    .eq('id', id)
    .eq('org_id', profile.org_id)
    .single()

  return data
}

export async function getDraftOrder(): Promise<Order | null> {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) return null

  const { data } = await supabase
    .from('orders')
    .select('*')
    .eq('org_id', profile.org_id)
    .eq('status', 'draft')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  return data
}

