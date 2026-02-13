'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Server, Check, AlertCircle, ArrowRight, Building2, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { testSyrveConnection, saveSyrveConfig } from '@/app/actions/sync'
import { useIslandStore } from '@/store/island-store'

interface SyrveOrganization {
  id: string
  name: string
}

export default function SetupApiPage() {
  const router = useRouter()
  const supabase = createClient()
  const { showLoading, showSuccess, showError } = useIslandStore()
  
  const [step, setStep] = useState<'org' | 'credentials' | 'organization' | 'complete'>('org')
  const [orgName, setOrgName] = useState('')
  const [apiLogin, setApiLogin] = useState('')
  const [organizations, setOrganizations] = useState<SyrveOrganization[]>([])
  const [selectedOrg, setSelectedOrg] = useState<string>('')
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checkingProfile, setCheckingProfile] = useState(true)
  const [hasOrg, setHasOrg] = useState(false)

  // Check if user already has an organization
  useEffect(() => {
    const checkProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.replace('/auth/login')
          return
        }

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('org_id')
          .eq('id', user.id)
          .maybeSingle()

        // If there's an error (like RLS failure) or no profile, show org creation
        if (profileError) {
          console.log('Profile fetch error:', profileError.message)
          // Check if it's an RLS error or just no profile
          if (profileError.code === 'PGRST116' || profileError.message.includes('No rows')) {
            // No profile exists yet - show org creation
            setStep('org')
          } else {
            // Other error - might be RLS or connection issue
            console.error('Profile fetch error:', profileError)
            setError('Failed to load profile. Please refresh the page.')
            setStep('org')
          }
        } else {
          const profileData = profile as { org_id: string | null } | null
          if (profileData?.org_id) {
            setHasOrg(true)
            setStep('credentials')
          } else {
            setStep('org')
          }
        }
      } catch (err) {
        console.error('Profile check error:', err)
        setError('Failed to check profile. Please refresh the page.')
        setStep('org')
      } finally {
        setCheckingProfile(false)
      }
    }

    checkProfile()
  }, [supabase, router])

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Not authenticated')
        return
      }

      showLoading('Creating organization...')

      // Create organization
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: org, error: orgError } = await (supabase
        .from('organizations') as any)
        .insert({ name: orgName })
        .select('id')
        .single()

      if (orgError) {
        // Try using RPC if direct insert fails (RLS issue)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: orgId, error: rpcError } = await (supabase.rpc as any)('create_organization_with_profile', {
          org_name: orgName,
          user_id: user.id,
          user_email: user.email || '',
          user_full_name: user.user_metadata?.full_name || user.email || '',
        })

        if (rpcError) {
          console.error('RPC error:', rpcError)
          // If RPC fails, try manual approach as fallback
          if (rpcError.message?.includes('function') || rpcError.message?.includes('does not exist')) {
            setError('Database function not available. Please contact support or try again later.')
            showError('Database function not available')
          } else {
            throw rpcError
          }
          return
        }

        if (!orgId) {
          setError('Organization creation returned no ID. Please try again.')
          showError('Failed to create organization')
          return
        }

        showSuccess('Organization created!')
        // Wait a moment for database to sync
        await new Promise(resolve => setTimeout(resolve, 500))
        setHasOrg(true)
        setStep('credentials')
        return
      }

      // Update profile with org_id
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: profileError } = await (supabase
        .from('profiles') as any)
        .upsert({
          id: user.id,
          org_id: org.id,
          email: user.email || '',
          full_name: user.user_metadata?.full_name || user.email || '',
        })

      if (profileError) {
        throw profileError
      }

      showSuccess('Organization created!')
      setHasOrg(true)
      setStep('credentials')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create organization'
      setError(message)
      showError(message)
    } finally {
      setSaving(false)
    }
  }

  const handleTestConnection = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setTesting(true)

    try {
      showLoading('Testing Syrve connection...')
      const result = await testSyrveConnection(apiLogin)

      if (result.success && result.organizations) {
        setOrganizations(result.organizations)
        if (result.organizations.length === 1) {
          setSelectedOrg(result.organizations[0].id)
        }
        setStep('organization')
        showSuccess('Connection successful')
      } else {
        setError(result.error || 'Connection failed')
        showError('Connection failed')
      }
    } catch {
      setError('Failed to test connection')
      showError('Connection failed')
    } finally {
      setTesting(false)
    }
  }

  const handleSaveConfig = async () => {
    if (!selectedOrg) {
      setError('Please select an organization')
      return
    }

    setSaving(true)
    setError(null)

    try {
      showLoading('Saving configuration...')
      const result = await saveSyrveConfig({
        apiLogin,
        organizationId: selectedOrg,
      })

      if (result.success) {
        setStep('complete')
        showSuccess('Configuration saved')
        setTimeout(() => {
          router.push('/')
          router.refresh()
        }, 1500)
      } else {
        setError(result.error || 'Failed to save configuration')
        showError('Failed to save')
      }
    } catch {
      setError('Failed to save configuration')
      showError('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const handleSkip = () => {
    router.push('/')
    router.refresh()
  }

  if (checkingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 py-12 bg-background">
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm mx-auto"
      >
        {step === 'org' && (
          <>
            <header className="text-center mb-10">
              <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Building2 className="w-8 h-8 text-accent" />
              </div>
              <h1 className="text-h1 text-primary">Name your organization</h1>
              <p className="text-body text-secondary mt-2">
                This is your team&apos;s workspace for inventory management
              </p>
            </header>

            <form onSubmit={handleCreateOrg} className="space-y-4">
              <div>
                <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full bg-surface border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  placeholder="Le Pain Quotidien Brussels"
                  autoFocus
                />
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-error/10 border border-error/20 rounded-card px-4 py-3 flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-error flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-error">{error}</p>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={saving || !orgName.trim()}
                className="w-full bg-accent text-white rounded-card px-4 py-3.5 text-body font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <>
                    <span>Continue</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        {step === 'credentials' && (
          <>
            <header className="text-center mb-10">
              <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Server className="w-8 h-8 text-accent" />
              </div>
              <h1 className="text-h1 text-primary">Connect to Syrve</h1>
              <p className="text-body text-secondary mt-2">
                Link your POS system to sync products and inventory automatically
              </p>
            </header>

            <form onSubmit={handleTestConnection} className="space-y-4">
              <div>
                <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                  API Login Key
                </label>
                <input
                  type="text"
                  value={apiLogin}
                  onChange={(e) => setApiLogin(e.target.value)}
                  className="w-full bg-surface border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                  placeholder="Your Syrve API login"
                  autoFocus
                />
                <p className="text-caption text-secondary mt-2">
                  Find this in your Syrve Dashboard under API Settings
                </p>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-error/10 border border-error/20 rounded-card px-4 py-3 flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-error flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-error">{error}</p>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={testing || !apiLogin}
                className="w-full bg-primary text-white rounded-card px-4 py-3.5 text-body font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                {testing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Testing connection...</span>
                  </>
                ) : (
                  <>
                    <span>Test Connection</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSkip}
                className="w-full text-secondary text-body py-2 active:text-primary transition-colors"
              >
                Skip for now
              </button>
            </form>
          </>
        )}

        {step === 'organization' && (
          <>
            <header className="text-center mb-10">
              <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-success" />
              </div>
              <h1 className="text-h1 text-primary">Connection Successful</h1>
              <p className="text-body text-secondary mt-2">
                Select the organization to sync with
              </p>
            </header>

            <div className="space-y-4">
              <div className="bg-surface rounded-card border border-border overflow-hidden">
                {organizations.map((org, index) => (
                  <button
                    key={org.id}
                    onClick={() => setSelectedOrg(org.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                      index > 0 ? 'border-t border-border' : ''
                    } ${selectedOrg === org.id ? 'bg-accent/5' : 'active:bg-primary/5'}`}
                  >
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedOrg === org.id ? 'border-accent bg-accent' : 'border-border'
                    }`}>
                      {selectedOrg === org.id && (
                        <Check className="w-3 h-3 text-white" />
                      )}
                    </div>
                    <Building2 className="w-5 h-5 text-secondary" />
                    <span className="text-body text-primary flex-1">{org.name}</span>
                  </button>
                ))}
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-error/10 border border-error/20 rounded-card px-4 py-3 flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-error flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-error">{error}</p>
                </motion.div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('credentials')}
                  className="flex-1 bg-surface border border-border text-primary rounded-card px-4 py-3.5 text-body font-medium active:scale-[0.98] transition-transform"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={saving || !selectedOrg}
                  className="flex-1 bg-accent text-white rounded-card px-4 py-3.5 text-body font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}

        {step === 'complete' && (
          <header className="text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="w-20 h-20 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-6"
            >
              <Check className="w-10 h-10 text-success" />
            </motion.div>
            <h1 className="text-h1 text-primary">All Set</h1>
            <p className="text-body text-secondary mt-2">
              Your Syrve connection is configured. Redirecting to inventory...
            </p>
          </header>
        )}
      </motion.div>
    </div>
  )
}
