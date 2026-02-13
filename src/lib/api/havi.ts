/**
 * HAVI Order API Integration
 */

// ============================================
// TYPES
// ============================================

export interface HaviConfig {
  apiKey: string
  customerCode: string
  endpoint?: string
}

export interface HaviOrderItem {
  productCode: string
  quantity: number
  unitPrice?: number
}

export interface HaviOrderRequest {
  customerCode: string
  orderDate: string
  deliveryDate: string
  items: HaviOrderItem[]
  notes?: string
}

export interface HaviOrderResponse {
  success: boolean
  orderId: string
  orderNumber: string
  status: 'received' | 'processing' | 'confirmed' | 'rejected'
  message?: string
  estimatedDelivery?: string
}

export interface HaviProductCatalog {
  products: Array<{
    code: string
    name: string
    unit: string
    minOrderQty: number
    pricePerUnit: number
  }>
}

// ============================================
// ERROR HANDLING
// ============================================

export class HaviApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public orderId?: string
  ) {
    super(message)
    this.name = 'HaviApiError'
  }
}

// ============================================
// API CLIENT
// ============================================

export class HaviClient {
  private config: HaviConfig
  private baseUrl: string

  constructor(config: HaviConfig) {
    this.config = config
    this.baseUrl = config.endpoint || 'https://api.havi.com/v1'
  }

  /**
   * Submit an order to HAVI
   */
  async submitOrder(order: Omit<HaviOrderRequest, 'customerCode'>): Promise<HaviOrderResponse> {
    const orderRequest: HaviOrderRequest = {
      ...order,
      customerCode: this.config.customerCode,
    }

    const response = await fetch(`${this.baseUrl}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.config.apiKey,
        'X-Customer-Code': this.config.customerCode,
      },
      body: JSON.stringify(orderRequest),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new HaviApiError(
        errorData.message || `Order submission failed: ${response.statusText}`,
        response.status
      )
    }

    return response.json()
  }

  /**
   * Get order status
   */
  async getOrderStatus(orderId: string): Promise<HaviOrderResponse> {
    const response = await fetch(`${this.baseUrl}/orders/${orderId}`, {
      method: 'GET',
      headers: {
        'X-API-Key': this.config.apiKey,
        'X-Customer-Code': this.config.customerCode,
      },
    })

    if (!response.ok) {
      throw new HaviApiError(
        `Failed to get order status: ${response.statusText}`,
        response.status,
        orderId
      )
    }

    return response.json()
  }

  /**
   * Get product catalog
   */
  async getProductCatalog(): Promise<HaviProductCatalog> {
    const response = await fetch(`${this.baseUrl}/products`, {
      method: 'GET',
      headers: {
        'X-API-Key': this.config.apiKey,
        'X-Customer-Code': this.config.customerCode,
      },
    })

    if (!response.ok) {
      throw new HaviApiError(
        `Failed to get product catalog: ${response.statusText}`,
        response.status
      )
    }

    return response.json()
  }

  /**
   * Validate order before submission
   */
  validateOrder(items: HaviOrderItem[]): { valid: boolean; errors: string[] } {
    const errors: string[] = []

    if (items.length === 0) {
      errors.push('Order must contain at least one item')
    }

    for (const item of items) {
      if (!item.productCode) {
        errors.push('Product code is required for all items')
      }
      if (item.quantity <= 0) {
        errors.push(`Invalid quantity for product ${item.productCode}`)
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    }
  }
}

// ============================================
// FACTORY FUNCTION
// ============================================

export function createHaviClient(config: HaviConfig): HaviClient {
  return new HaviClient(config)
}

// ============================================
// ORDER FORMATTING HELPERS
// ============================================

export function formatOrderForHavi(
  items: Array<{
    havi_id: string | null
    sku: string | null
    quantity: number
  }>,
  deliveryDate: Date
): Omit<HaviOrderRequest, 'customerCode'> {
  const haviItems: HaviOrderItem[] = items
    .filter(item => item.havi_id || item.sku)
    .map(item => ({
      productCode: item.havi_id || item.sku || '',
      quantity: item.quantity,
    }))

  return {
    orderDate: new Date().toISOString().split('T')[0],
    deliveryDate: deliveryDate.toISOString().split('T')[0],
    items: haviItems,
  }
}

