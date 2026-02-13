'use client'

import { useState, useEffect, useCallback } from 'react'

export interface NetworkStatus {
  isOnline: boolean
  wasOffline: boolean
  effectiveType: 'slow-2g' | '2g' | '3g' | '4g' | 'unknown'
  downlink: number | null
  rtt: number | null
}

/**
 * Hook to monitor network connectivity status
 * Shows when the user goes offline (e.g., in the basement/cooler)
 * 
 * @example
 * ```tsx
 * const { isOnline, wasOffline } = useNetworkStatus()
 * 
 * if (!isOnline) {
 *   showOfflineIndicator()
 * }
 * ```
 */
export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>({
    isOnline: typeof window !== 'undefined' ? navigator.onLine : true,
    wasOffline: false,
    effectiveType: 'unknown',
    downlink: null,
    rtt: null,
  })

  const updateNetworkInfo = useCallback(() => {
    if (typeof window === 'undefined') return

    const connection = (navigator as any).connection || 
                       (navigator as any).mozConnection || 
                       (navigator as any).webkitConnection

    setStatus(prev => ({
      ...prev,
      effectiveType: connection?.effectiveType || 'unknown',
      downlink: connection?.downlink || null,
      rtt: connection?.rtt || null,
    }))
  }, [])

  const handleOnline = useCallback(() => {
    setStatus(prev => ({
      ...prev,
      isOnline: true,
    }))
    updateNetworkInfo()
  }, [updateNetworkInfo])

  const handleOffline = useCallback(() => {
    setStatus(prev => ({
      ...prev,
      isOnline: false,
      wasOffline: true,
    }))
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    // Initial check
    updateNetworkInfo()

    // Listen for online/offline events
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Listen for connection changes (if available)
    const connection = (navigator as any).connection || 
                       (navigator as any).mozConnection || 
                       (navigator as any).webkitConnection

    if (connection) {
      connection.addEventListener('change', updateNetworkInfo)
    }

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      
      if (connection) {
        connection.removeEventListener('change', updateNetworkInfo)
      }
    }
  }, [handleOnline, handleOffline, updateNetworkInfo])

  return status
}

/**
 * Check if currently online (non-hook version for one-time checks)
 */
export function checkOnline(): boolean {
  if (typeof window === 'undefined') return true
  return navigator.onLine
}

