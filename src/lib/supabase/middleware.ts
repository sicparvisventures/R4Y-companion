import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  const pathname = request.nextUrl.pathname

  // Allow demo routes without auth
  if (pathname.startsWith('/demo')) {
    return response
  }

  // Allow offline page
  if (pathname === '/offline') {
    return response
  }

  // Allow /home (launchpad) as public landing page
  if (pathname === '/home') {
    return response
  }

  // Refresh session if expired - IMPORTANT: use getUser() not getSession()
  // getUser() validates the JWT on the server, getSession() just reads the cookie
  const { data: { user }, error: userError } = await supabase.auth.getUser()

  // Auth pages - redirect to appropriate page if already authenticated
  const authPaths = ['/auth/login', '/auth/signup']
  const isAuthPath = authPaths.some(path => pathname.startsWith(path))

  // Setup/onboarding paths - allow if authenticated but no org
  const setupPaths = ['/setup-api', '/onboarding']
  const isSetupPath = setupPaths.some(path => pathname.startsWith(path))

  // Protected routes - require authentication AND org_id
  const protectedPaths = ['/', '/order', '/insights', '/settings']
  const isProtectedPath = protectedPaths.some(path => 
    pathname === path || 
    (path !== '/' && pathname.startsWith(path + '/'))
  )

  // Not authenticated
  if (!user || userError) {
    // Allow auth pages
    if (isAuthPath) {
      return response
    }
    // Redirect root to /home (public launchpad)
    if (pathname === '/') {
      return NextResponse.redirect(new URL('/home', request.url))
    }
    // Redirect other protected pages to /home
    if (isProtectedPath || isSetupPath) {
      return NextResponse.redirect(new URL('/home', request.url))
    }
    return response
  }

  // User is authenticated - check if they have an org_id
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('org_id')
    .eq('id', user.id)
    .maybeSingle() // Use maybeSingle to handle no profile case without error

  // User has an org if they have a profile with an org_id
  const hasOrg = profile?.org_id && !profileError
  
  // User has a profile but no org (partial setup)
  const hasProfileWithoutOrg = profile && !profile.org_id && !profileError

  // Authenticated user on auth pages - redirect based on org status
  if (isAuthPath) {
    if (hasOrg) {
      return NextResponse.redirect(new URL('/', request.url))
    } else {
      return NextResponse.redirect(new URL('/setup-api', request.url))
    }
  }

  // Authenticated user without org trying to access protected pages
  if (isProtectedPath && !hasOrg) {
    return NextResponse.redirect(new URL('/setup-api', request.url))
  }

  // Authenticated user with org trying to access setup pages
  if (isSetupPath && hasOrg) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return response
}
