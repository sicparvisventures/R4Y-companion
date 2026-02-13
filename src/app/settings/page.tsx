import { getCurrentProfile, getOrganization, getTeamMembers, getPendingInvitations } from '@/lib/supabase/queries'
import { redirect } from 'next/navigation'
import { SettingsClient } from './settings-client'

export default async function SettingsPage() {
  const profile = await getCurrentProfile()
  
  if (!profile) {
    redirect('/home')
  }

  const [organization, teamMembers, pendingInvitations] = await Promise.all([
    getOrganization(),
    getTeamMembers(),
    getPendingInvitations(),
  ])

  if (!organization) {
    redirect('/setup-api')
  }

  return (
    <SettingsClient
      profile={profile}
      organization={organization}
      teamMembers={teamMembers}
      pendingInvitations={pendingInvitations}
    />
  )
}
