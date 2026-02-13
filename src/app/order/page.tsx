import { getCurrentProfile, getOrganization, getProducts } from '@/lib/supabase/queries'
import { redirect } from 'next/navigation'
import { OrderClient } from './order-client'

export default async function OrderPage() {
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

  // Filter products that need ordering (below par)
  const lowStockProducts = products.filter(p => p.stock_actual < p.stock_par_min)

  return (
    <OrderClient
      organization={organization}
      products={products}
      lowStockProducts={lowStockProducts}
    />
  )
}
