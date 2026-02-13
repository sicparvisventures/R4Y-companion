'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/supabase/queries'
import { inviteSchema } from '@/lib/validations/auth'
import { revalidatePath } from 'next/cache'

export async function inviteTeamMember(formData: FormData) {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) {
    return { error: 'Not authenticated' }
  }

  const email = formData.get('email') as string
  const role = formData.get('role') as 'manager' | 'admin'

  try {
    const validated = inviteSchema.parse({ email, role })

    // Check if user already exists in org
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('org_id', profile.org_id)
      .eq('email', validated.email)
      .single()

    if (existingProfile) {
      return { error: 'User is already a member of this organization' }
    }

    // Check for existing pending invitation
    const { data: existingInvite } = await supabase
      .from('invitations')
      .select('id')
      .eq('org_id', profile.org_id)
      .eq('email', validated.email)
      .eq('status', 'pending')
      .single()

    if (existingInvite) {
      return { error: 'An invitation has already been sent to this email' }
    }

    // Create invitation
    const { error: insertError } = await supabase
      .from('invitations')
      .insert({
        org_id: profile.org_id,
        email: validated.email,
        role: validated.role,
        invited_by: profile.id,
      })

    if (insertError) {
      return { error: insertError.message }
    }

    // TODO: Send invitation email via Supabase Edge Function or external service
    // For now, the invitation link would be: /auth/signup?invitation={id}

    revalidatePath('/settings')
    return { success: true }
  } catch (err) {
    if (err instanceof Error) {
      return { error: err.message }
    }
    return { error: 'Failed to send invitation' }
  }
}

export async function cancelInvitation(invitationId: string) {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) {
    return { error: 'Not authenticated' }
  }

  const { error } = await supabase
    .from('invitations')
    .delete()
    .eq('id', invitationId)
    .eq('org_id', profile.org_id)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/settings')
  return { success: true }
}

export async function resendInvitation(invitationId: string) {
  const supabase = createClient()
  const profile = await getCurrentProfile()
  
  if (!profile?.org_id) {
    return { error: 'Not authenticated' }
  }

  // Update expires_at to extend the invitation
  const { error } = await supabase
    .from('invitations')
    .update({
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .eq('id', invitationId)
    .eq('org_id', profile.org_id)

  if (error) {
    return { error: error.message }
  }

  // TODO: Resend invitation email

  revalidatePath('/settings')
  return { success: true }
}

