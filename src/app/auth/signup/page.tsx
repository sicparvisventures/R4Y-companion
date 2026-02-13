'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { signUpSchema, type SignUpInput } from '@/lib/validations/auth'
import { Eye, EyeOff, ArrowRight, Building2, Loader2 } from 'lucide-react'

function SignUpForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const invitationId = searchParams.get('invitation')
  const supabase = createClient()
  
  const [step, setStep] = useState<'account' | 'organization'>(invitationId ? 'account' : 'account')
  const [formData, setFormData] = useState<SignUpInput>({
    email: '',
    password: '',
    fullName: '',
    organizationName: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleAccountStep = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!formData.email || !formData.password || !formData.fullName) {
      setError('Please fill in all fields')
      return
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }

    // If joining via invitation, skip org step
    if (invitationId) {
      handleInvitationSignUp()
    } else {
      setStep('organization')
    }
  }

  const handleInvitationSignUp = async () => {
    setLoading(true)
    setError(null)

    try {
      // Sign up the user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.fullName,
          },
        },
      })

      if (authError) {
        setError(authError.message)
        return
      }

      if (!authData.user) {
        setError('Failed to create account')
        return
      }

      // Accept the invitation
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: inviteError } = await (supabase.rpc as any)('accept_invitation', {
        invitation_id: invitationId!,
        user_id: authData.user.id,
        user_email: formData.email,
        user_full_name: formData.fullName,
      })

      if (inviteError) {
        setError(inviteError.message)
        return
      }

      router.push('/')
      router.refresh()
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleOrganizationSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const validated = signUpSchema.parse(formData)

      // Sign up the user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: validated.email,
        password: validated.password,
        options: {
          data: {
            full_name: validated.fullName,
          },
        },
      })

      if (authError) {
        setError(authError.message)
        return
      }

      if (!authData.user) {
        setError('Failed to create account')
        return
      }

      // Create organization and profile
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: orgId, error: orgError } = await (supabase.rpc as any)('create_organization_with_profile', {
          org_name: validated.organizationName,
          user_id: authData.user.id,
          user_email: validated.email,
          user_full_name: validated.fullName,
        })

        if (orgError) {
          console.error('Organization creation error:', orgError)
          setError(orgError.message || 'Failed to create organization. Please try again.')
          setLoading(false)
          return
        }

        if (!orgId) {
          console.error('Organization creation returned no ID')
          setError('Failed to create organization. Please try again.')
          setLoading(false)
          return
        }

        // Verify the profile was created correctly
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        const { data: profile, error: profileCheckError } = await supabase
          .from('profiles')
          .select('org_id')
          .eq('id', authData.user.id)
          .single()

        if (profileCheckError || !profile?.org_id) {
          console.error('Profile verification failed:', profileCheckError)
          setError('Organization created but profile verification failed. Please contact support.')
          setLoading(false)
          return
        }

        // Redirect to API setup page for new organizations
        router.push('/setup-api')
        router.refresh()
      } catch (rpcError) {
        console.error('RPC call failed:', rpcError)
        setError(rpcError instanceof Error ? rpcError.message : 'Failed to create organization. Please try again.')
        setLoading(false)
        return
      }
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      key={step}
      initial={{ opacity: 0, x: step === 'organization' ? 20 : 0, y: step === 'account' ? 20 : 0 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full max-w-sm mx-auto"
    >
      {step === 'account' ? (
        <>
          <header className="text-center mb-10">
            <h1 className="text-h1 text-primary">
              {invitationId ? 'Join your team' : 'Create account'}
            </h1>
            <p className="text-body text-secondary mt-2">
              {invitationId 
                ? 'Complete your profile to get started'
                : 'Start managing your inventory'}
            </p>
          </header>

          <form onSubmit={handleAccountStep} className="space-y-4">
            <div>
              <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full bg-surface border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                placeholder="John Doe"
                autoComplete="name"
              />
            </div>

            <div>
              <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-surface border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                placeholder="you@company.com"
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full bg-surface border border-border rounded-standard px-4 py-3 pr-12 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-200 rounded-standard px-4 py-3"
              >
                <p className="text-sm text-red-600">{error}</p>
              </motion.div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-white rounded-standard px-4 py-3.5 text-body font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              {loading ? (
                <span>Creating account...</span>
              ) : (
                <>
                  <span>{invitationId ? 'Join team' : 'Continue'}</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        </>
      ) : (
        <>
          <header className="text-center mb-10">
            <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-accent" />
            </div>
            <h1 className="text-h1 text-primary">Name your organization</h1>
            <p className="text-body text-secondary mt-2">
              This is your team&apos;s workspace
            </p>
          </header>

          <form onSubmit={handleOrganizationSubmit} className="space-y-4">
            <div>
              <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                Organization Name
              </label>
              <input
                type="text"
                value={formData.organizationName}
                onChange={(e) => setFormData({ ...formData, organizationName: e.target.value })}
                className="w-full bg-surface border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                placeholder="Acme Bakery"
                autoFocus
              />
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-200 rounded-standard px-4 py-3"
              >
                <p className="text-sm text-red-600">{error}</p>
              </motion.div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep('account')}
                className="flex-1 bg-surface border border-border text-primary rounded-standard px-4 py-3.5 text-body font-medium active:scale-[0.98] transition-transform"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading || !formData.organizationName}
                className="flex-1 bg-accent text-white rounded-standard px-4 py-3.5 text-body font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                {loading ? (
                  <span>Creating...</span>
                ) : (
                  <>
                    <span>Create</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </>
      )}

      {step === 'account' && !invitationId && (
        <p className="text-center text-secondary mt-8">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-accent font-medium">
            Sign in
          </Link>
        </p>
      )}
    </motion.div>
  )
}

function SignUpLoading() {
  return (
    <div className="w-full max-w-sm mx-auto flex flex-col items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-accent animate-spin" />
      <p className="text-secondary mt-4">Loading...</p>
    </div>
  )
}

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center px-6 py-12 bg-background">
      <Suspense fallback={<SignUpLoading />}>
        <SignUpForm />
      </Suspense>
    </div>
  )
}
