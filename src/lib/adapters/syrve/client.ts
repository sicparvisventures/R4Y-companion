import type {
  SyrveConfig,
  SyrveAuthResponse,
  SyrveStockResponse,
  SyrveStockItem,
  SyrveNomenclatureResponse,
  SyrveStoresResponse,
  SyrveApiError,
  SyrveSyncResult,
  ProductStockUpdate,
} from './types'
import { createClient } from '@/lib/supabase/server'
import type { Product } from '@/lib/supabase/types'

// ============================================
// SYRVE API CLIENT
// ============================================

const SYRVE_API_BASE = 'https://api-ru.iiko.services/api/1'

export class SyrveClient {
  private config: SyrveConfig
  private token: string | null = null
  private tokenExpiry: Date | null = null

  constructor(config: SyrveConfig) {
    this.config = config
  }

  // ============================================
  // AUTHENTICATION
  // ============================================

  private async authenticate(): Promise<string> {
    // Check if we have a valid token (tokens last 15 minutes)
    if (this.token && this.tokenExpiry && this.tokenExpiry > new Date()) {
      return this.token
    }

    const response = await fetch(`${SYRVE_API_BASE}/access_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        apiLogin: this.config.apiLogin,
      }),
    })

    if (!response.ok) {
      const error = await response.json() as SyrveApiError
      throw new Error(`Syrve auth failed: ${error.errorDescription || error.error}`)
    }

    const data = await response.json() as SyrveAuthResponse
    this.token = data.token
    // Token expires in 15 minutes, we'll refresh at 14 minutes
    this.tokenExpiry = new Date(Date.now() + 14 * 60 * 1000)
    
    return this.token
  }

  private async request<T>(
    endpoint: string,
    body: Record<string, unknown>
  ): Promise<T> {
    const token = await this.authenticate()

    const response = await fetch(`${SYRVE_API_BASE}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.json() as SyrveApiError
      throw new Error(`Syrve API error: ${error.errorDescription || error.error}`)
    }

    return response.json() as Promise<T>
  }

  // ============================================
  // STOCK OPERATIONS
  // ============================================

  async getStock(terminalIds?: string[]): Promise<SyrveStockItem[]> {
    const data = await this.request<SyrveStockResponse>('/reserve/available_balance', {
      organizationIds: [this.config.organizationId],
      terminalIds: terminalIds || [],
    })

    return data.stockItems
  }

  // ============================================
  // NOMENCLATURE/PRODUCTS
  // ============================================

  async getNomenclature(): Promise<SyrveNomenclatureResponse> {
    return this.request<SyrveNomenclatureResponse>('/nomenclature', {
      organizationId: this.config.organizationId,
    })
  }

  // ============================================
  // STORES/TERMINALS
  // ============================================

  async getStores(): Promise<SyrveStoresResponse> {
    return this.request<SyrveStoresResponse>('/terminal_groups', {
      organizationIds: [this.config.organizationId],
      includeDisabled: false,
    })
  }
}

// ============================================
// SYNC FUNCTIONS
// ============================================

export async function syncStockFromSyrve(
  orgId: string,
  syrveConfig: SyrveConfig
): Promise<SyrveSyncResult> {
  const supabase = createClient()
  const errors: string[] = []
  const updates: ProductStockUpdate[] = []

  try {
    // Initialize Syrve client
    const client = new SyrveClient(syrveConfig)

    // Fetch current stock from Syrve
    const stockItems = await client.getStock()

    // Get products from our database that have syrve_id
    const { data: products, error: fetchError } = await supabase
      .from('products')
      .select('*')
      .eq('org_id', orgId)
      .not('syrve_id', 'is', null)

    if (fetchError) {
      throw new Error(`Failed to fetch products: ${fetchError.message}`)
    }

    if (!products || products.length === 0) {
      return {
        success: true,
        syncedProducts: 0,
        errors: ['No products with Syrve IDs found'],
        timestamp: new Date().toISOString(),
      }
    }

    // Create a map of Syrve product IDs to stock amounts
    const stockMap = new Map<string, number>()
    for (const item of stockItems) {
      // Aggregate stock across all stores
      const current = stockMap.get(item.productId) || 0
      stockMap.set(item.productId, current + item.amount)
    }

    // Update each product
    for (const product of products) {
      if (!product.syrve_id) continue

      const newStock = stockMap.get(product.syrve_id)
      
      if (newStock !== undefined) {
        const stockChanged = newStock !== product.stock_actual

        updates.push({
          productId: product.id,
          syrveId: product.syrve_id,
          stockActual: Math.floor(newStock),
          previousStock: product.stock_actual,
          changed: stockChanged,
        })

        if (stockChanged) {
          const { error: updateError } = await supabase
            .from('products')
            .update({ stock_actual: Math.floor(newStock) })
            .eq('id', product.id)

          if (updateError) {
            errors.push(`Failed to update ${product.name}: ${updateError.message}`)
          }
        }
      }
    }

    const syncedCount = updates.filter(u => u.changed).length

    return {
      success: errors.length === 0,
      syncedProducts: syncedCount,
      errors,
      timestamp: new Date().toISOString(),
    }
  } catch (error) {
    return {
      success: false,
      syncedProducts: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
      timestamp: new Date().toISOString(),
    }
  }
}

// ============================================
// IMPORT PRODUCTS FROM SYRVE
// ============================================

export async function importProductsFromSyrve(
  orgId: string,
  syrveConfig: SyrveConfig
): Promise<{ success: boolean; imported: number; errors: string[] }> {
  const supabase = createClient()
  const errors: string[] = []
  let imported = 0

  try {
    const client = new SyrveClient(syrveConfig)
    
    // Get nomenclature (products)
    const nomenclature = await client.getNomenclature()
    
    // Get current stock
    const stockItems = await client.getStock()
    const stockMap = new Map<string, number>()
    for (const item of stockItems) {
      const current = stockMap.get(item.productId) || 0
      stockMap.set(item.productId, current + item.amount)
    }

    // Filter to goods only (not modifiers)
    const goods = nomenclature.products.filter(
      p => p.type === 'Good' && !p.isDeleted
    )

    // Get existing products to avoid duplicates
    const { data: existingProducts } = await supabase
      .from('products')
      .select('syrve_id')
      .eq('org_id', orgId)

    type ExistingProduct = { syrve_id: string | null }
    const existingSyrveIds = new Set(
      (existingProducts as ExistingProduct[] || []).map((p: ExistingProduct) => p.syrve_id).filter(Boolean)
    )

    // Import new products
    for (const product of goods) {
      if (existingSyrveIds.has(product.id)) continue

      const stock = stockMap.get(product.id) || 0
      const category = nomenclature.groups.find(g => g.id === product.groupId)

      const { error: insertError } = await supabase
        .from('products')
        .insert({
          org_id: orgId,
          name: product.name,
          sku: product.article || product.code,
          stock_actual: Math.floor(stock),
          stock_par_min: 10, // Default par level
          category: category?.name || 'Uncategorized',
          photo_url: product.imageLinks?.[0] || null,
          syrve_id: product.id,
        })

      if (insertError) {
        errors.push(`Failed to import ${product.name}: ${insertError.message}`)
      } else {
        imported++
      }
    }

    return { success: errors.length === 0, imported, errors }
  } catch (error) {
    return {
      success: false,
      imported: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
    }
  }
}

