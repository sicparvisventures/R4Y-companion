'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/supabase/queries'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createTeamMemberSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(1, 'Full name is required'),
  role: z.enum(['manager', 'admin']),
})

// ============================================
// CREATE TEAM MEMBER
// Creates a new user account and profile in one transaction
// ============================================

export async function createTeamMember(
  input: z.infer<typeof createTeamMemberSchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    // Only admins can create team members
    if (profile.role !== 'admin') {
      return { success: false, error: 'Only admins can create team members' }
    }

    const validated = createTeamMemberSchema.parse(input)
    const supabase = createClient()

    // Create the user with Supabase Admin API
    // Note: This requires service_role key in production
    // For now, we'll use the regular signup flow
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: validated.email,
      password: validated.password,
      email_confirm: true, // Auto-confirm email
      user_metadata: {
        full_name: validated.fullName,
      },
    })

    if (authError) {
      // If admin API fails, try regular signup
      // This happens when using anon key
      const { data: signupData, error: signupError } = await supabase.auth.signUp({
        email: validated.email,
        password: validated.password,
        options: {
          data: {
            full_name: validated.fullName,
          },
        },
      })

      if (signupError) {
        return { success: false, error: signupError.message }
      }

      if (!signupData.user) {
        return { success: false, error: 'Failed to create user' }
      }

      // Create profile linked to org
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: profileError } = await (supabase.from('profiles').upsert as any)({
        id: signupData.user.id,
        org_id: profile.org_id,
        email: validated.email,
        full_name: validated.fullName,
        role: validated.role,
      })

      if (profileError) {
        return { success: false, error: profileError.message }
      }

      revalidatePath('/settings')
      return { success: true }
    }

    if (!authData.user) {
      return { success: false, error: 'Failed to create user' }
    }

    // Create profile linked to org
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: profileError } = await (supabase.from('profiles').upsert as any)({
      id: authData.user.id,
      org_id: profile.org_id,
      email: validated.email,
      full_name: validated.fullName,
      role: validated.role,
    })

    if (profileError) {
      return { success: false, error: profileError.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0].message }
    }
    console.error('Create team member error:', error)
    return { success: false, error: 'Failed to create team member' }
  }
}

// ============================================
// REMOVE TEAM MEMBER
// ============================================

export async function removeTeamMember(
  memberId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    // Only admins can remove team members
    if (profile.role !== 'admin') {
      return { success: false, error: 'Only admins can remove team members' }
    }

    // Cannot remove yourself
    if (memberId === profile.id) {
      return { success: false, error: 'Cannot remove yourself' }
    }

    const supabase = createClient()

    // Remove the profile (this unlinks them from the org)
    // The auth user remains but without org access
    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', memberId)
      .eq('org_id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Failed to remove team member' }
  }
}

// ============================================
// UPDATE TEAM MEMBER ROLE
// ============================================

export async function updateTeamMemberRole(
  memberId: string,
  role: 'manager' | 'admin'
): Promise<{ success: boolean; error?: string }> {
  try {
    const profile = await getCurrentProfile()
    if (!profile?.org_id) {
      return { success: false, error: 'Not authenticated' }
    }

    // Only admins can change roles
    if (profile.role !== 'admin') {
      return { success: false, error: 'Only admins can change roles' }
    }

    // Cannot change your own role
    if (memberId === profile.id) {
      return { success: false, error: 'Cannot change your own role' }
    }

    const supabase = createClient()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from('profiles').update as any)({ role })
      .eq('id', memberId)
      .eq('org_id', profile.org_id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/settings')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Failed to update role' }
  }
}

