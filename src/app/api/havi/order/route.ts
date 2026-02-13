import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { submitOrderToHavi, type HaviConfig, type OrderItem } from '@/lib/adapters/havi'

interface OrderRequestBody {
  orderId: string
  items: OrderItem[]
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient()
    
    // Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Parse request body
    const body = await request.json() as OrderRequestBody
    
    if (!body.orderId || !body.items || body.items.length === 0) {
      return NextResponse.json(
        { error: 'Invalid request: orderId and items are required' },
        { status: 400 }
      )
    }

    // Get user's profile and organization
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('org_id')
      .eq('id', user.id)
      .single()

    if (profileError || !profile?.org_id) {
      return NextResponse.json(
        { error: 'Organization not found' },
        { status: 404 }
      )
    }

    // Verify the order belongs to this organization
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', body.orderId)
      .eq('org_id', profile.org_id)
      .single()

    if (orderError || !order) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      )
    }

    if (order.status !== 'draft') {
      return NextResponse.json(
        { error: 'Order has already been submitted' },
        { status: 400 }
      )
    }

    // Get organization's Havi config
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('havi_config')
      .eq('id', profile.org_id)
      .single()

    if (orgError || !org) {
      return NextResponse.json(
        { error: 'Organization configuration not found' },
        { status: 404 }
      )
    }

    const haviConfig = org.havi_config as unknown as HaviConfig | null

    if (!haviConfig?.apiKey || !haviConfig?.customerCode) {
      return NextResponse.json(
        { error: 'HAVI is not configured for this organization' },
        { status: 400 }
      )
    }

    // Submit order to HAVI
    const result = await submitOrderToHavi(
      profile.org_id,
      body.orderId,
      body.items,
      {
        apiUrl: haviConfig.apiUrl || 'https://api.havi.com',
        apiKey: haviConfig.apiKey,
        customerCode: haviConfig.customerCode,
      }
    )

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Order submission failed' },
        { status: 500 }
      )
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('HAVI order error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Order failed' },
      { status: 500 }
    )
  }
}

