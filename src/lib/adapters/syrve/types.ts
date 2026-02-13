// ============================================
// SYRVE API - TypeScript Interfaces
// Based on Syrve/iiko API documentation
// ============================================

// Authentication
export interface SyrveAuthRequest {
  apiLogin: string
}

export interface SyrveAuthResponse {
  correlationId: string
  token: string
}

// Organization
export interface SyrveOrganization {
  id: string
  name: string
  country: string
  restaurantAddress: string
  latitude: number
  longitude: number
  useUaeAddressingSystem: boolean
  version: number
  currencyIsoName: string
  currencyMinimumDenomination: number
  countryPhoneCode: string
  marketingSourceRequiredInDelivery: boolean
  defaultDeliveryCityId: string | null
  deliveryCityIds: string[] | null
  deliveryServiceType: string
  defaultCallCenterPaymentTypeId: string | null
  orderItemCommentEnabled: boolean
  inn: string | null
  addressFormatType: string
  isConfirmationEnabled: boolean
  confirmAllowedIntervalInMinutes: number | null
  isCloud: boolean
}

// Stock/Inventory
export interface SyrveStockRequest {
  organizationId: string
  terminalIds?: string[]
  timestamp?: string
}

export interface SyrveStockItem {
  productId: string
  storeId: string
  amount: number
  productArticle: string | null
}

export interface SyrveStockResponse {
  correlationId: string
  stockItems: SyrveStockItem[]
}

// Product/Nomenclature
export interface SyrveProduct {
  id: string
  code: string | null
  name: string
  description: string | null
  article: string | null
  parentGroup: string | null
  productCategoryId: string | null
  type: 'Dish' | 'Good' | 'Modifier'
  measureUnit: string
  sizePrices: SyrveSizePrice[]
  modifierSchemaId: string | null
  modifierSchemaName: string | null
  splittable: boolean
  useBalanceForSell: boolean
  canSetOpenPrice: boolean
  groupId: string | null
  groupName: string | null
  imageLinks: string[]
  doNotPrintInCheque: boolean
  weight: number
  order: number
  isDeleted: boolean
  tags: string[] | null
}

export interface SyrveSizePrice {
  sizeId: string | null
  price: {
    currentPrice: number
    isIncludedInMenu: boolean
    nextPrice: number | null
    nextIncludedInMenu: boolean
    nextDatePrice: string | null
  }
}

export interface SyrveNomenclatureResponse {
  correlationId: string
  groups: SyrveProductGroup[]
  productCategories: SyrveProductCategory[]
  products: SyrveProduct[]
  sizes: SyrveSize[]
  revision: number
}

export interface SyrveProductGroup {
  id: string
  name: string
  description: string | null
  parentGroup: string | null
  order: number
  isDeleted: boolean
  imageLinks: string[]
  isGroupModifier: boolean
  seoDescription: string | null
  seoKeywords: string | null
  seoText: string | null
  seoTitle: string | null
  tags: string[] | null
}

export interface SyrveProductCategory {
  id: string
  name: string
  isDeleted: boolean
}

export interface SyrveSize {
  id: string
  name: string
  priority: number | null
  isDefault: boolean
}

// Stores/Terminals
export interface SyrveStore {
  id: string
  name: string
  code: string | null
  address: string | null
  type: string
}

export interface SyrveStoresResponse {
  correlationId: string
  terminalGroups: SyrveTerminalGroup[]
}

export interface SyrveTerminalGroup {
  organizationId: string
  items: SyrveTerminal[]
}

export interface SyrveTerminal {
  id: string
  name: string
  address: string | null
  timeZone: string
}

// API Error
export interface SyrveApiError {
  correlationId: string
  errorDescription: string
  error: string
}

// ============================================
// Internal Types for LPQ Integration
// ============================================

export interface SyrveConfig {
  apiUrl: string
  apiLogin: string
  organizationId: string
}

export interface SyrveSyncResult {
  success: boolean
  syncedProducts: number
  errors: string[]
  timestamp: string
}

export interface ProductStockUpdate {
  productId: string
  syrveId: string
  stockActual: number
  previousStock: number
  changed: boolean
}

