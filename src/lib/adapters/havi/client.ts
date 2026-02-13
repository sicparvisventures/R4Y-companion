import type {
  HaviConfig,
  HaviOrderRequest,
  HaviOrderResponse,
  HaviOrderStatusRequest,
  HaviOrderStatusResponse,
  HaviProductCatalogRequest,
  HaviProductCatalogResponse,
  HaviError,
  OrderSubmissionResult,
  OrderItem,
} from './types'
import { createClient } from '@/lib/supabase/server'
import type { Database, ProductMapping } from '@/lib/supabase/types'

// ============================================
// HAVI API CLIENT
// ============================================

export class HaviClient {
  private config: HaviConfig

  constructor(config: HaviConfig) {
    this.config = config
  }

  // ============================================
  // HTTP HELPERS
  // ============================================

  private async request<T>(
    endpoint: string,
    method: 'GET' | 'POST' | 'PUT' = 'POST',
    body?: Record<string, unknown>
  ): Promise<T> {
    const url = `${this.config.apiUrl}${endpoint}`

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-API-Key': this.config.apiKey,
      'X-Customer-Code': this.config.customerCode,
    }

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })

    const data = await response.json()

    if (!response.ok) {
      const error = data as { error?: HaviError }
      throw new Error(
        error.error?.message || `HAVI API error: ${response.status}`
      )
    }

    return data as T
  }

  // ============================================
  // ORDER OPERATIONS
  // ============================================

  async submitOrder(order: HaviOrderRequest): Promise<HaviOrderResponse> {
    return this.request<HaviOrderResponse>('/orders/v1', 'POST', order as unknown as Record<string, unknown>)
  }

  async getOrderStatus(
    request: HaviOrderStatusRequest
  ): Promise<HaviOrderStatusResponse> {
    return this.request<HaviOrderStatusResponse>('/orders/v1/status', 'POST', request as unknown as Record<string, unknown>)
  }

  // ============================================
  // PRODUCT CATALOG
  // ============================================

  async getProductCatalog(
    request: HaviProductCatalogRequest
  ): Promise<HaviProductCatalogResponse> {
    return this.request<HaviProductCatalogResponse>('/products/v1/catalog', 'POST', request as unknown as Record<string, unknown>)
  }
}

// ============================================
// ORDER SUBMISSION FUNCTIONS
// ============================================

export async function submitOrderToHavi(
  orgId: string,
  orderId: string,
  items: OrderItem[],
  haviConfig: HaviConfig
): Promise<OrderSubmissionResult> {
  const supabase = createClient() as ReturnType<typeof createClient>

  try {
    const client = new HaviClient(haviConfig)

    // Generate order number
    const orderNumber = `LPQ-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`

    // Calculate delivery date (next business day)
    const deliveryDate = getNextBusinessDay()

    // Resolve HAVI IDs using product mappings
    const resolvedItems = await resolveHaviIds(supabase, orgId, items)

    // Filter out items without HAVI IDs
    const validItems = resolvedItems.filter(item => item.haviId)

    if (validItems.length === 0) {
      return {
        success: false,
        error: 'No items have valid HAVI product mappings. Please configure mappings in Settings.',
      }
    }

    // Build order request
    const orderRequest: HaviOrderRequest = {
      header: {
        orderNumber,
        orderDate: new Date().toISOString(),
        customerCode: haviConfig.customerCode,
        deliveryDate: deliveryDate.toISOString(),
        orderType: 'STANDARD',
        notes: `LPQ Order ${orderId}`,
      },
      lines: validItems.map((item, index) => ({
        lineNumber: index + 1,
        productCode: item.haviId,
        productDescription: item.productName,
        quantity: item.quantity,
        unitOfMeasure: item.unitOfMeasure || 'EA', // Each
        unitPrice: item.unitPrice,
      })),
    }

    // Submit to HAVI
    const response = await client.submitOrder(orderRequest)

    if (!response.success || !response.orderConfirmation) {
      throw new Error(response.error?.message || 'Order submission failed')
    }

    // Update order in database
    const { error: updateError } = await supabase
      .from('orders')
      .update({
        status: 'sent' as const,
        external_ref: response.orderConfirmation.confirmationNumber,
      })
      .eq('id', orderId)
      .eq('org_id', orgId)

    if (updateError) {
      console.error('Failed to update order status:', updateError)
    }

    return {
      success: true,
      confirmationNumber: response.orderConfirmation.confirmationNumber,
      estimatedDelivery: response.orderConfirmation.estimatedDeliveryDate,
      details: response.orderConfirmation,
    }
  } catch (error) {
    // Update order status to reflect failure
    await supabase
      .from('orders')
      .update({ status: 'draft' as const })
      .eq('id', orderId)
      .eq('org_id', orgId)

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

// ============================================
// RESOLVE HAVI IDS FROM MAPPINGS
// ============================================

interface ResolvedOrderItem extends OrderItem {
  unitOfMeasure?: string
}

interface ProductWithMapping {
  id: string
  syrve_id: string | null
  havi_id: string | null
}

interface MappingRecord {
  syrve_id: string
  havi_id: string | null
  havi_unit_of_measure: string | null
}

async function resolveHaviIds(
  supabase: ReturnType<typeof createClient>,
  orgId: string,
  items: OrderItem[]
): Promise<ResolvedOrderItem[]> {
  // Get product IDs to look up
  const productIds = items.map(i => i.productId)

  // Get products with their syrve_id and direct havi_id
  const { data: products } = await supabase
    .from('products')
    .select('id, syrve_id, havi_id')
    .in('id', productIds)
    .eq('org_id', orgId)

  const typedProducts = (products || []) as ProductWithMapping[]
  const productMap = new Map(typedProducts.map((p: ProductWithMapping) => [p.id, p]))

  // Get syrve_ids for mapping lookup
  const syrveIds = typedProducts
    .filter((p: ProductWithMapping) => p.syrve_id && !p.havi_id)
    .map((p: ProductWithMapping) => p.syrve_id!)

  // Get confirmed mappings
  const { data: mappings } = await supabase
    .from('product_mappings')
    .select('syrve_id, havi_id, havi_unit_of_measure')
    .eq('org_id', orgId)
    .in('syrve_id', syrveIds)
    .eq('is_confirmed', true)

  const typedMappings = (mappings || []) as MappingRecord[]
  const mappingMap = new Map(typedMappings.map((m: MappingRecord) => [m.syrve_id, m]))

  // Resolve each item
  return items.map(item => {
    const product = productMap.get(item.productId)
    let resolvedHaviId = item.haviId
    let unitOfMeasure: string | undefined

    // Priority 1: Direct havi_id from item
    if (resolvedHaviId) {
      return { ...item, unitOfMeasure }
    }

    // Priority 2: Direct havi_id from product
    if (product?.havi_id) {
      resolvedHaviId = product.havi_id
      return { ...item, haviId: resolvedHaviId, unitOfMeasure }
    }

    // Priority 3: Look up in mappings
    if (product?.syrve_id) {
      const mapping = mappingMap.get(product.syrve_id)
      if (mapping?.havi_id) {
        resolvedHaviId = mapping.havi_id
        unitOfMeasure = mapping.havi_unit_of_measure || undefined
      }
    }

    return { ...item, haviId: resolvedHaviId, unitOfMeasure }
  })
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function getNextBusinessDay(): Date {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  
  // Skip weekends
  const day = date.getDay()
  if (day === 0) date.setDate(date.getDate() + 1) // Sunday -> Monday
  if (day === 6) date.setDate(date.getDate() + 2) // Saturday -> Monday
  
  // Set to morning delivery time
  date.setHours(9, 0, 0, 0)
  
  return date
}

// ============================================
// MOCK CLIENT FOR DEVELOPMENT
// ============================================

export class MockHaviClient {
  private config: HaviConfig

  constructor(config: HaviConfig) {
    this.config = config
  }

  async submitOrder(order: HaviOrderRequest): Promise<HaviOrderResponse> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1500))

    // Simulate success
    const confirmationNumber = `HAVI-${Date.now()}`
    
    return {
      success: true,
      orderConfirmation: {
        confirmationNumber,
        orderNumber: order.header.orderNumber,
        status: 'CONFIRMED',
        estimatedDeliveryDate: order.header.deliveryDate,
        totalAmount: order.lines.reduce(
          (sum, line) => sum + (line.unitPrice || 0) * line.quantity,
          0
        ),
        currency: 'EUR',
        lines: order.lines.map(line => ({
          lineNumber: line.lineNumber,
          productCode: line.productCode,
          confirmedQuantity: line.quantity,
          status: 'CONFIRMED' as const,
        })),
      },
    }
  }

  async getOrderStatus(
    request: HaviOrderStatusRequest
  ): Promise<HaviOrderStatusResponse> {
    await new Promise(resolve => setTimeout(resolve, 500))

    return {
      success: true,
      orders: [
        {
          orderNumber: request.orderNumber || 'LPQ-TEST',
          confirmationNumber: 'HAVI-TEST-123',
          status: 'PROCESSING',
          orderDate: new Date().toISOString(),
          deliveryDate: getNextBusinessDay().toISOString(),
          totalLines: 5,
          totalAmount: 250.0,
        },
      ],
    }
  }

  async getProductCatalog(
    request: HaviProductCatalogRequest
  ): Promise<HaviProductCatalogResponse> {
    await new Promise(resolve => setTimeout(resolve, 800))

    // Mock HAVI catalog for LPQ
    return {
      success: true,
      products: [
        {
          productCode: 'HAVI-BKR-001',
          description: 'Croissant Butter Premium',
          category: 'Bakery',
          unitOfMeasure: 'EA',
          packSize: '50 stuks',
          unitPrice: 0.85,
          currency: 'EUR',
          minimumOrderQuantity: 50,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-BKR-002',
          description: 'Pain au Chocolat',
          category: 'Bakery',
          unitOfMeasure: 'EA',
          packSize: '40 stuks',
          unitPrice: 0.95,
          currency: 'EUR',
          minimumOrderQuantity: 40,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-BKR-003',
          description: 'Baguette Tradition 250g',
          category: 'Bakery',
          unitOfMeasure: 'EA',
          packSize: '20 stuks',
          unitPrice: 1.20,
          currency: 'EUR',
          minimumOrderQuantity: 20,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-BKR-004',
          description: 'Sourdough Loaf 500g',
          category: 'Bakery',
          unitOfMeasure: 'EA',
          packSize: '12 stuks',
          unitPrice: 2.50,
          currency: 'EUR',
          minimumOrderQuantity: 12,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-BEV-001',
          description: 'Espresso Beans Premium Blend 1kg',
          category: 'Beverages',
          unitOfMeasure: 'KG',
          packSize: '6 x 1kg',
          unitPrice: 18.50,
          currency: 'EUR',
          minimumOrderQuantity: 6,
          available: true,
          leadTimeDays: 2,
        },
        {
          productCode: 'HAVI-BEV-002',
          description: 'Oat Milk Barista 1L',
          category: 'Beverages',
          unitOfMeasure: 'L',
          packSize: '12 x 1L',
          unitPrice: 2.80,
          currency: 'EUR',
          minimumOrderQuantity: 12,
          available: true,
          leadTimeDays: 2,
        },
        {
          productCode: 'HAVI-BEV-003',
          description: 'Almond Milk Unsweetened 1L',
          category: 'Beverages',
          unitOfMeasure: 'L',
          packSize: '12 x 1L',
          unitPrice: 3.20,
          currency: 'EUR',
          minimumOrderQuantity: 12,
          available: true,
          leadTimeDays: 2,
        },
        {
          productCode: 'HAVI-ING-001',
          description: 'Butter Unsalted Premium 500g',
          category: 'Ingredients',
          unitOfMeasure: 'KG',
          packSize: '10 x 500g',
          unitPrice: 4.50,
          currency: 'EUR',
          minimumOrderQuantity: 10,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-ING-002',
          description: 'Flour All-Purpose 25kg',
          category: 'Ingredients',
          unitOfMeasure: 'KG',
          packSize: '25kg zak',
          unitPrice: 22.00,
          currency: 'EUR',
          minimumOrderQuantity: 1,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-ING-003',
          description: 'Sugar White Granulated 10kg',
          category: 'Ingredients',
          unitOfMeasure: 'KG',
          packSize: '10kg zak',
          unitPrice: 12.00,
          currency: 'EUR',
          minimumOrderQuantity: 1,
          available: true,
          leadTimeDays: 1,
        },
        {
          productCode: 'HAVI-SUP-001',
          description: 'Napkins White 2-ply',
          category: 'Supplies',
          unitOfMeasure: 'PK',
          packSize: '1000 stuks',
          unitPrice: 15.00,
          currency: 'EUR',
          minimumOrderQuantity: 1,
          available: true,
          leadTimeDays: 3,
        },
        {
          productCode: 'HAVI-SUP-002',
          description: 'Paper Cups 12oz',
          category: 'Supplies',
          unitOfMeasure: 'PK',
          packSize: '500 stuks',
          unitPrice: 35.00,
          currency: 'EUR',
          minimumOrderQuantity: 1,
          available: true,
          leadTimeDays: 3,
        },
      ],
    }
  }
}

// Factory function to get appropriate client
export function createHaviClient(config: HaviConfig, useMock = false): HaviClient | MockHaviClient {
  if (useMock || process.env.NODE_ENV === 'development') {
    return new MockHaviClient(config)
  }
  return new HaviClient(config)
}

