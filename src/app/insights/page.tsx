import { getCurrentProfile, getOrganization, getProducts } from '@/lib/supabase/queries'
import { redirect } from 'next/navigation'
import { InsightsClient } from './insights-client'

export default async function InsightsPage() {
  const profile = await getCurrentProfile()
  
  if (!profile) {
    redirect('/home')
  }

  const [organization, products] = await Promise.all([
    getOrganization(),
    getProducts(),
  ])

  if (!organization) {
    redirect('/setup-api')
  }

  return (
    <InsightsClient
      organization={organization}
      products={products}
    />
  )
}
