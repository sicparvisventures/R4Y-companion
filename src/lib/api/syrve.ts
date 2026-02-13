/**
 * Syrve API Integration
 * Based on https://api-eu.syrve.live/docs
 */

const SYRVE_API_BASE = 'https://api-eu.syrve.live/api/1'

// ============================================
// TYPES
// ============================================

export interface SyrveConfig {
  apiLogin: string
  organizationId?: string
}

export interface SyrveAuthResponse {
  correlationId: string
  token: string
}

export interface SyrveNomenclatureItem {
  id: string
  name: string
  code: string
  productGroupId: string
  type: string
  isDeleted: boolean
  measureUnit: string
  defaultSalePrice?: number
}

export interface SyrveNomenclatureResponse {
  correlationId: string
  groups: Array<{
    id: string
    name: string
    isDeleted: boolean
  }>
  products: SyrveNomenclatureItem[]
  revision: number
}

export interface SyrveStockItem {
  productId: string
  amount: number
}

export interface SyrveStockResponse {
  correlationId: string
  items: SyrveStockItem[]
}

// Sales data types
export interface SyrveSalesItem {
  productId: string
  productName: string
  amount: number
  sum: number
}

export interface SyrveSalesResponse {
  correlationId: string
  items: SyrveSalesItem[]
}

export interface SyrveSalesRequest {
  organizationId: string
  from: string // ISO date
  to: string // ISO date
}

export interface SyrveOrganization {
  id: string
  name: string
}

export interface SyrveOrganizationsResponse {
  correlationId: string
  organizations: SyrveOrganization[]
}

// ============================================
// ERROR HANDLING
// ============================================

export class SyrveApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public correlationId?: string
  ) {
    super(message)
    this.name = 'SyrveApiError'
  }
}

// ============================================
// API CLIENT
// ============================================

export class SyrveClient {
  private token: string | null = null
  private tokenExpiry: Date | null = null
  private config: SyrveConfig

  constructor(config: SyrveConfig) {
    this.config = config
  }

  /**
   * Get access token (POST /api/1/access_token)
   */
  async authenticate(): Promise<string> {
    // Return cached token if still valid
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
      throw new SyrveApiError(
        `Authentication failed: ${response.statusText}`,
        response.status
      )
    }

    const data: SyrveAuthResponse = await response.json()
    this.token = data.token
    // Token expires in 1 hour, refresh 5 minutes early
    this.tokenExpiry = new Date(Date.now() + 55 * 60 * 1000)

    return this.token
  }

  /**
   * Get list of organizations
   */
  async getOrganizations(): Promise<SyrveOrganization[]> {
    const token = await this.authenticate()

    const response = await fetch(`${SYRVE_API_BASE}/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    })

    if (!response.ok) {
      throw new SyrveApiError(
        `Failed to get organizations: ${response.statusText}`,
        response.status
      )
    }

    const data: SyrveOrganizationsResponse = await response.json()
    return data.organizations
  }

  /**
   * Get product nomenclature (POST /api/1/nomenclature)
   */
  async getNomenclature(organizationId?: string): Promise<SyrveNomenclatureResponse> {
    const token = await this.authenticate()
    const orgId = organizationId || this.config.organizationId

    if (!orgId) {
      throw new SyrveApiError('Organization ID is required')
    }

    const response = await fetch(`${SYRVE_API_BASE}/nomenclature`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        organizationId: orgId,
      }),
    })

    if (!response.ok) {
      throw new SyrveApiError(
        `Failed to get nomenclature: ${response.statusText}`,
        response.status
      )
    }

    return response.json()
  }

  /**
   * Get stock levels (POST /api/1/inventory/stock_and_sales)
   */
  async getStock(organizationId?: string): Promise<SyrveStockItem[]> {
    const token = await this.authenticate()
    const orgId = organizationId || this.config.organizationId

    if (!orgId) {
      throw new SyrveApiError('Organization ID is required')
    }

    const response = await fetch(`${SYRVE_API_BASE}/inventory/stock_and_sales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        organizationId: orgId,
      }),
    })

    if (!response.ok) {
      throw new SyrveApiError(
        `Failed to get stock: ${response.statusText}`,
        response.status
      )
    }

    const data: SyrveStockResponse = await response.json()
    return data.items
  }

  /**
   * Get sales data for a date range (POST /api/1/olap/by_product)
   */
  async getSalesData(
    from: Date,
    to: Date,
    organizationId?: string
  ): Promise<SyrveSalesItem[]> {
    const token = await this.authenticate()
    const orgId = organizationId || this.config.organizationId

    if (!orgId) {
      throw new SyrveApiError('Organization ID is required')
    }

    const response = await fetch(`${SYRVE_API_BASE}/olap/by_product`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        organizationId: orgId,
        from: from.toISOString(),
        to: to.toISOString(),
        groupBy: ['Product'],
      }),
    })

    if (!response.ok) {
      throw new SyrveApiError(
        `Failed to get sales data: ${response.statusText}`,
        response.status
      )
    }

    const data: SyrveSalesResponse = await response.json()
    return data.items || []
  }

  /**
   * Get sales data for the last N days
   */
  async getSalesHistory(days: number = 7, organizationId?: string): Promise<{
    salesByProduct: Map<string, { totalSold: number; avgDailySales: number }>
    totalDays: number
  }> {
    const to = new Date()
    const from = new Date()
    from.setDate(from.getDate() - days)

    try {
      const salesData = await this.getSalesData(from, to, organizationId)
      
      const salesByProduct = new Map<string, { totalSold: number; avgDailySales: number }>()
      
      for (const item of salesData) {
        salesByProduct.set(item.productId, {
          totalSold: item.amount,
          avgDailySales: item.amount / days,
        })
      }

      return { salesByProduct, totalDays: days }
    } catch (error) {
      console.error('Failed to get sales history:', error)
      return { salesByProduct: new Map(), totalDays: days }
    }
  }

  /**
   * Sync products from Syrve to local format
   */
  async syncProducts(organizationId?: string): Promise<{
    products: Array<{
      syrve_id: string
      name: string
      sku: string
      category: string
      stock_actual: number
    }>
    categories: string[]
  }> {
    const [nomenclature, stock] = await Promise.all([
      this.getNomenclature(organizationId),
      this.getStock(organizationId),
    ])

    // Create stock lookup
    const stockMap = new Map(stock.map(s => [s.productId, s.amount]))

    // Create category lookup
    const categoryMap = new Map(
      nomenclature.groups
        .filter(g => !g.isDeleted)
        .map(g => [g.id, g.name])
    )

    // Map products
    const products = nomenclature.products
      .filter(p => !p.isDeleted && p.type === 'Product')
      .map(p => ({
        syrve_id: p.id,
        name: p.name,
        sku: p.code,
        category: categoryMap.get(p.productGroupId) || 'Uncategorized',
        stock_actual: Math.floor(stockMap.get(p.id) || 0),
      }))

    const categories = Array.from(new Set(products.map(p => p.category)))

    return { products, categories }
  }
}

// ============================================
// FACTORY FUNCTION
// ============================================

export function createSyrveClient(config: SyrveConfig): SyrveClient {
  return new SyrveClient(config)
}

