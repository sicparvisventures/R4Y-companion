'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { signInSchema, type SignInInput } from '@/lib/validations/auth'
import { Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [formData, setFormData] = useState<SignInInput>({
    email: '',
    password: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)

  // Check if already logged in on mount
  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession()
        
        if (sessionError) {
          console.error('Session error:', sessionError)
          setCheckingSession(false)
          return
        }
        
        if (session?.user) {
          // User is already logged in, check if they have a profile with org_id
          const { data: profile } = await supabase
            .from('profiles')
            .select('org_id')
            .eq('id', session.user.id)
            .single()

          const profileData = profile as { org_id: string | null } | null
          if (profileData?.org_id) {
            // Has org, redirect to inventory
            router.replace('/')
          } else {
            // No org, redirect to setup
            router.replace('/setup-api')
          }
          return
        }
      } catch (err) {
        console.error('Session check error:', err)
      }
      setCheckingSession(false)
    }

    // Set a timeout to ensure we don't get stuck in loading state
    const timeout = setTimeout(() => {
      setCheckingSession(false)
    }, 3000)

    checkSession()

    return () => clearTimeout(timeout)

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          // Force refresh server components
          router.refresh()
          
          // Small delay to ensure cookies are set
          await new Promise(resolve => setTimeout(resolve, 100))
          
          // Check profile for org_id
          const { data: profile } = await supabase
            .from('profiles')
            .select('org_id')
            .eq('id', session.user.id)
            .single()

          const profileData2 = profile as { org_id: string | null } | null
          if (profileData2?.org_id) {
            router.replace('/')
          } else {
            router.replace('/setup-api')
          }
        }
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const validated = signInSchema.parse(formData)
      
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: validated.email,
        password: validated.password,
      })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      if (!data.session) {
        setError('Login failed. Please try again.')
        setLoading(false)
        return
      }

      // Force refresh to update server state
      router.refresh()
      
      // Wait for cookies to be set properly
      await new Promise(resolve => setTimeout(resolve, 150))

      // Check profile for org_id
      const { data: profile } = await supabase
        .from('profiles')
        .select('org_id')
        .eq('id', data.user.id)
        .single()

      const profileData3 = profile as { org_id: string | null } | null
      if (profileData3?.org_id) {
        router.replace('/')
      } else {
        router.replace('/setup-api')
      }
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message)
      }
      setLoading(false)
    }
  }

  // Show loading while checking session
  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 py-12 bg-background">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm mx-auto"
      >
        <header className="text-center mb-10">
          <h1 className="text-h1 text-primary">Welcome back</h1>
          <p className="text-body text-secondary mt-2">
            Sign in to your account
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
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
              disabled={loading}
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
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary"
                disabled={loading}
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
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign in</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-secondary mt-8">
          Don&apos;t have an account?{' '}
          <Link href="/auth/signup" className="text-accent font-medium">
            Sign up
          </Link>
        </p>
      </motion.div>
    </div>
  )
}
