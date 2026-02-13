import { getCurrentProfile, getOrganization, getProductsByCategory } from '@/lib/supabase/queries'
import { redirect } from 'next/navigation'
import { HomeClient } from './home-client'

export default async function Home() {
  const profile = await getCurrentProfile()
  
  // Redirect to /home (public launchpad) if not authenticated
  if (!profile) {
    redirect('/home')
  }

  const [organization, productsByCategory] = await Promise.all([
    getOrganization(),
    getProductsByCategory(),
  ])

  // Redirect to setup if no organization
  if (!organization) {
    redirect('/setup-api')
  }

  return (
    <HomeClient
      profile={profile}
      organization={organization}
      productsByCategory={productsByCategory}
    />
  )
}
