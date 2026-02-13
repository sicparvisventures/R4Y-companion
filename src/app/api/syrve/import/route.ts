import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { importProductsFromSyrve, type SyrveConfig } from '@/lib/adapters/syrve'

export async function POST() {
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

    // Get organization's Syrve config
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('syrve_config')
      .eq('id', profile.org_id)
      .single()

    if (orgError || !org) {
      return NextResponse.json(
        { error: 'Organization configuration not found' },
        { status: 404 }
      )
    }

    const syrveConfig = org.syrve_config as unknown as SyrveConfig | null

    if (!syrveConfig?.apiLogin || !syrveConfig?.organizationId) {
      return NextResponse.json(
        { error: 'Syrve is not configured for this organization' },
        { status: 400 }
      )
    }

    // Import products
    const result = await importProductsFromSyrve(profile.org_id, {
      apiUrl: syrveConfig.apiUrl || 'https://api-ru.iiko.services/api/1',
      apiLogin: syrveConfig.apiLogin,
      organizationId: syrveConfig.organizationId,
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Syrve import error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Import failed' },
      { status: 500 }
    )
  }
}

