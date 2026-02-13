import type { ProductImageSearchResult, LocalEvent } from './types'

const TAVILY_API_URL = 'https://api.tavily.com/search'

interface TavilySearchResponse {
  results: Array<{
    title: string
    url: string
    content: string
    score: number
  }>
  images?: Array<{
    url: string
    description?: string
  }>
}

// ============================================
// LOCAL EVENT DETECTION
// ============================================

export interface EventSearchResult {
  events: LocalEvent[]
  raw_results: TavilySearchResponse['results']
}

export async function searchLocalEvents(
  city: string,
  daysAhead: number = 7
): Promise<EventSearchResult> {
  const apiKey = process.env.TAVILY_API_KEY

  if (!apiKey) {
    console.warn('Tavily API key not configured')
    return { events: [], raw_results: [] }
  }

  // Calculate date range
  const today = new Date()
  const endDate = new Date(today)
  endDate.setDate(endDate.getDate() + daysAhead)
  
  const dateRange = `${today.toISOString().split('T')[0]} tot ${endDate.toISOString().split('T')[0]}`

  // Build search queries for different event types
  const eventQueries = [
    `evenementen ${city} ${dateRange} marathon hardlopen sport`,
    `festivals concerten ${city} deze week`,
    `markten beurzen ${city} ${dateRange}`,
    `grote evenementen ${city} ${new Date().getFullYear()}`,
  ]

  const allResults: TavilySearchResponse['results'] = []

  try {
    // Search for each query type
    for (const query of eventQueries) {
      const response = await fetch(TAVILY_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: apiKey,
          query,
          search_depth: 'advanced',
          include_answer: true,
          max_results: 5,
        }),
      })

      if (response.ok) {
        const data: TavilySearchResponse = await response.json()
        allResults.push(...data.results)
      }

      // Small delay between requests
      await new Promise(resolve => setTimeout(resolve, 200))
    }

    // Parse events from results
    const events = parseEventsFromResults(allResults, city)

    return { events, raw_results: allResults }
  } catch (error) {
    console.error('Tavily event search error:', error)
    return { events: [], raw_results: [] }
  }
}

function parseEventsFromResults(
  results: TavilySearchResponse['results'],
  city: string
): LocalEvent[] {
  const events: LocalEvent[] = []
  const seenEvents = new Set<string>()

  // Keywords to identify event types
  const eventTypeKeywords: Record<LocalEvent['type'], string[]> = {
    marathon: ['marathon', 'hardloop', 'running', '10km', '21km', '42km', 'loop', 'run'],
    festival: ['festival', 'feest', 'carnaval', 'kermis'],
    concert: ['concert', 'optreden', 'muziek', 'show', 'live'],
    sports: ['voetbal', 'wielrennen', 'tennis', 'sport', 'match', 'wedstrijd'],
    market: ['markt', 'beurs', 'braderie', 'rommelmarkt', 'kerstmarkt'],
    holiday: ['feestdag', 'vakantie', 'pasen', 'kerst', 'nieuwjaar'],
    other: [],
  }

  // Impact keywords
  const highImpactKeywords = ['marathon', 'festival', 'groot', 'duizenden', 'massaal', 'internationaal']
  const mediumImpactKeywords = ['concert', 'markt', 'beurs', 'evenement']

  for (const result of results) {
    const content = (result.title + ' ' + result.content).toLowerCase()
    
    // Skip if already seen similar event
    const eventKey = result.title.toLowerCase().slice(0, 30)
    if (seenEvents.has(eventKey)) continue
    seenEvents.add(eventKey)

    // Determine event type
    let eventType: LocalEvent['type'] = 'other'
    for (const [type, keywords] of Object.entries(eventTypeKeywords)) {
      if (keywords.some(kw => content.includes(kw))) {
        eventType = type as LocalEvent['type']
        break
      }
    }

    // Skip if no clear event type found
    if (eventType === 'other' && !content.includes('evenement')) continue

    // Determine impact
    let impact: LocalEvent['expected_impact'] = 'low'
    if (highImpactKeywords.some(kw => content.includes(kw))) {
      impact = 'high'
    } else if (mediumImpactKeywords.some(kw => content.includes(kw))) {
      impact = 'medium'
    }

    // Extract date (simplified - in production would use NLP)
    const dateMatch = content.match(/(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})|(\d{1,2}\s+(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december))/i)
    const eventDate = dateMatch ? dateMatch[0] : 'Binnenkort'

    events.push({
      name: result.title.slice(0, 100),
      date: eventDate,
      type: eventType,
      location: city,
      expected_impact: impact,
      description: result.content.slice(0, 200),
      source_url: result.url,
    })
  }

  // Sort by impact (high first)
  const impactOrder = { high: 0, medium: 1, low: 2 }
  events.sort((a, b) => impactOrder[a.expected_impact] - impactOrder[b.expected_impact])

  return events.slice(0, 10) // Return top 10 events
}

// ============================================
// PRODUCT IMAGE SEARCH
// ============================================

export async function searchProductImage(
  productName: string,
  category?: string | null
): Promise<ProductImageSearchResult> {
  const apiKey = process.env.TAVILY_API_KEY

  if (!apiKey) {
    console.warn('Tavily API key not configured')
    return {
      product_id: '',
      image_url: null,
      source: null,
      confidence: 0,
    }
  }

  // Build search query optimized for bakery/food products
  const searchQuery = buildImageSearchQuery(productName, category)

  try {
    const response = await fetch(TAVILY_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_key: apiKey,
        query: searchQuery,
        search_depth: 'basic',
        include_images: true,
        include_image_descriptions: true,
        max_results: 5,
      }),
    })

    if (!response.ok) {
      throw new Error(`Tavily API error: ${response.status}`)
    }

    const data: TavilySearchResponse = await response.json()

    // Try to find a good image from the results
    const imageUrl = findBestImage(data, productName)

    return {
      product_id: '',
      image_url: imageUrl,
      source: 'tavily',
      confidence: imageUrl ? 80 : 0,
    }
  } catch (error) {
    console.error('Tavily image search error:', error)
    return {
      product_id: '',
      image_url: null,
      source: null,
      confidence: 0,
    }
  }
}

function buildImageSearchQuery(productName: string, category?: string | null): string {
  // Create a search query optimized for finding product images
  const baseQuery = productName.toLowerCase()
  
  // Add context based on category
  const categoryContext = category ? ` ${category.toLowerCase()}` : ''
  
  // Add bakery/food context for better results
  const contextTerms = [
    'bakery',
    'food',
    'product photo',
    'high quality',
  ]

  // Determine if this is a bakery item, beverage, or ingredient
  if (category) {
    const cat = category.toLowerCase()
    if (cat.includes('bakery') || cat.includes('bread') || cat.includes('pastry')) {
      return `${baseQuery} bakery pastry professional photo`
    }
    if (cat.includes('beverage') || cat.includes('drink') || cat.includes('coffee')) {
      return `${baseQuery} beverage cafe professional photo`
    }
    if (cat.includes('ingredient')) {
      return `${baseQuery} ingredient cooking professional photo`
    }
  }

  return `${baseQuery}${categoryContext} food product professional photo`
}

function findBestImage(data: TavilySearchResponse, productName: string): string | null {
  // First, check dedicated images array
  if (data.images && data.images.length > 0) {
    // Filter for likely high-quality images
    const goodImages = data.images.filter(img => {
      const url = img.url.toLowerCase()
      // Prefer certain image sources and formats
      const isGoodSource = 
        url.includes('unsplash') ||
        url.includes('pexels') ||
        url.includes('shutterstock') ||
        url.includes('istockphoto') ||
        url.includes('gettyimages') ||
        url.includes('.jpg') ||
        url.includes('.jpeg') ||
        url.includes('.png') ||
        url.includes('.webp')
      
      // Avoid thumbnails and icons
      const isNotThumbnail = 
        !url.includes('thumb') &&
        !url.includes('icon') &&
        !url.includes('logo') &&
        !url.includes('favicon')

      return isGoodSource && isNotThumbnail
    })

    if (goodImages.length > 0) {
      return goodImages[0].url
    }

    // Fall back to first image
    return data.images[0].url
  }

  // Try to extract image URLs from search results
  for (const result of data.results) {
    // Check if the URL itself is an image
    if (isImageUrl(result.url)) {
      return result.url
    }
  }

  return null
}

function isImageUrl(url: string): boolean {
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif']
  const lowerUrl = url.toLowerCase()
  return imageExtensions.some(ext => lowerUrl.includes(ext))
}

// ============================================
// BATCH IMAGE SEARCH
// ============================================

export async function searchProductImages(
  products: Array<{ id: string; name: string; category?: string | null }>
): Promise<ProductImageSearchResult[]> {
  // Process in batches to avoid rate limiting
  const batchSize = 3
  const results: ProductImageSearchResult[] = []
  
  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize)
    
    const batchResults = await Promise.all(
      batch.map(async (product) => {
        const result = await searchProductImage(product.name, product.category)
        return {
          ...result,
          product_id: product.id,
        }
      })
    )
    
    results.push(...batchResults)
    
    // Small delay between batches to be respectful of rate limits
    if (i + batchSize < products.length) {
      await new Promise(resolve => setTimeout(resolve, 500))
    }
  }

  return results
}

// ============================================
// FALLBACK IMAGE GENERATION
// ============================================

// Returns a placeholder image URL based on category
export function getPlaceholderImage(category?: string | null): string {
  const categoryImages: Record<string, string> = {
    bakery: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=400&fit=crop',
    beverages: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&h=400&fit=crop',
    ingredients: 'https://images.unsplash.com/photo-1490818387583-1baba5e638af?w=400&h=400&fit=crop',
    supplies: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=400&fit=crop',
  }

  if (category) {
    const cat = category.toLowerCase()
    for (const [key, url] of Object.entries(categoryImages)) {
      if (cat.includes(key)) {
        return url
      }
    }
  }

  // Default food image
  return 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=400&fit=crop'
}

