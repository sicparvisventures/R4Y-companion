// ============================================
// HAVI API - TypeScript Interfaces
// Based on HAVI Food Service ordering API
// ============================================

// ============================================
// ORDER SUBMISSION
// ============================================

export interface HaviOrderRequest {
  header: HaviOrderHeader
  lines: HaviOrderLine[]
  delivery?: HaviDeliveryInfo
}

export interface HaviOrderHeader {
  orderNumber: string
  orderDate: string // ISO 8601 format
  customerCode: string
  deliveryDate: string // ISO 8601 format
  deliveryTimeSlot?: string
  poNumber?: string
  notes?: string
  orderType: 'STANDARD' | 'URGENT' | 'STANDING'
}

export interface HaviOrderLine {
  lineNumber: number
  productCode: string
  productDescription: string
  quantity: number
  unitOfMeasure: string
  unitPrice?: number
  notes?: string
}

export interface HaviDeliveryInfo {
  deliveryAddress: HaviAddress
  contactName?: string
  contactPhone?: string
  deliveryInstructions?: string
}

export interface HaviAddress {
  addressLine1: string
  addressLine2?: string
  city: string
  state?: string
  postalCode: string
  country: string
}

// ============================================
// ORDER RESPONSE
// ============================================

export interface HaviOrderResponse {
  success: boolean
  orderConfirmation?: HaviOrderConfirmation
  error?: HaviError
}

export interface HaviOrderConfirmation {
  confirmationNumber: string
  orderNumber: string
  status: HaviOrderStatus
  estimatedDeliveryDate: string
  totalAmount?: number
  currency?: string
  lines: HaviConfirmedLine[]
}

export interface HaviConfirmedLine {
  lineNumber: number
  productCode: string
  confirmedQuantity: number
  status: 'CONFIRMED' | 'PARTIAL' | 'BACKORDERED' | 'UNAVAILABLE'
  availableDate?: string
}

export type HaviOrderStatus = 
  | 'RECEIVED'
  | 'PROCESSING'
  | 'CONFIRMED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

// ============================================
// ORDER STATUS CHECK
// ============================================

export interface HaviOrderStatusRequest {
  orderNumber?: string
  confirmationNumber?: string
  customerCode: string
}

export interface HaviOrderStatusResponse {
  success: boolean
  orders?: HaviOrderSummary[]
  error?: HaviError
}

export interface HaviOrderSummary {
  orderNumber: string
  confirmationNumber: string
  status: HaviOrderStatus
  orderDate: string
  deliveryDate: string
  totalLines: number
  totalAmount?: number
}

// ============================================
// PRODUCT CATALOG
// ============================================

export interface HaviProductCatalogRequest {
  customerCode: string
  categoryCode?: string
  searchTerm?: string
}

export interface HaviProductCatalogResponse {
  success: boolean
  products?: HaviProduct[]
  error?: HaviError
}

export interface HaviProduct {
  productCode: string
  description: string
  category: string
  unitOfMeasure: string
  packSize: string
  unitPrice: number
  currency: string
  minimumOrderQuantity: number
  available: boolean
  leadTimeDays: number
  imageUrl?: string
}

// ============================================
// ERROR HANDLING
// ============================================

export interface HaviError {
  code: string
  message: string
  details?: string
  field?: string
}

export interface HaviValidationError {
  field: string
  message: string
  code: string
}

// ============================================
// AUTHENTICATION
// ============================================

export interface HaviAuthConfig {
  apiUrl: string
  apiKey: string
  customerCode: string
  secretKey?: string
}

export interface HaviAuthToken {
  accessToken: string
  expiresIn: number
  tokenType: string
}

// ============================================
// INTERNAL TYPES FOR LPQ INTEGRATION
// ============================================

export interface HaviConfig {
  apiUrl: string
  apiKey: string
  customerCode: string
}

export interface OrderSubmissionResult {
  success: boolean
  confirmationNumber?: string
  estimatedDelivery?: string
  error?: string
  details?: HaviOrderConfirmation
}

export interface OrderItem {
  productId: string
  productName: string
  haviId: string
  quantity: number
  unitPrice?: number
}

