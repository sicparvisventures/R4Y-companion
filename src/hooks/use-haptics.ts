'use client'

import { useCallback } from 'react'

/**
 * Haptic feedback patterns for iOS-like tactile responses
 * Uses the Vibration API where available
 */
export type HapticPattern = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection'

// Vibration patterns in milliseconds
const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,           // Light tap - navigation, toggles
  medium: 20,          // Medium tap - button press
  heavy: 30,           // Heavy tap - significant action
  success: [10, 50, 20], // Success - order complete, save success
  warning: [20, 30, 20, 30, 20], // Warning - attention needed
  error: [50, 100, 50], // Error - failed action
  selection: 5,        // Selection change - picker, slider
}

/**
 * Check if the device supports vibration
 */
function supportsVibration(): boolean {
  return typeof window !== 'undefined' && 
         'vibrate' in navigator &&
         typeof navigator.vibrate === 'function'
}

/**
 * Check if we're running as a PWA (standalone mode)
 */
function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.includes('android-app://')
  )
}

/**
 * Trigger haptic feedback with a specific pattern
 */
function triggerHaptic(pattern: HapticPattern): void {
  if (!supportsVibration()) return
  
  try {
    const vibrationPattern = HAPTIC_PATTERNS[pattern]
    navigator.vibrate(vibrationPattern)
  } catch (error) {
    // Silently fail if vibration is not allowed
    console.debug('Haptic feedback not available:', error)
  }
}

/**
 * Hook for haptic feedback throughout the app
 * 
 * @example
 * ```tsx
 * const { lightTap, success, error } = useHaptics()
 * 
 * // On button press
 * <button onClick={() => { lightTap(); handleClick(); }}>
 * 
 * // On order success
 * success()
 * showSuccess('Order sent!')
 * ```
 */
export function useHaptics() {
  const isEnabled = supportsVibration()
  const isPWA = isStandalone()

  const vibrate = useCallback((pattern: HapticPattern) => {
    triggerHaptic(pattern)
  }, [])

  const lightTap = useCallback(() => {
    triggerHaptic('light')
  }, [])

  const mediumTap = useCallback(() => {
    triggerHaptic('medium')
  }, [])

  const heavyTap = useCallback(() => {
    triggerHaptic('heavy')
  }, [])

  const success = useCallback(() => {
    triggerHaptic('success')
  }, [])

  const warning = useCallback(() => {
    triggerHaptic('warning')
  }, [])

  const error = useCallback(() => {
    triggerHaptic('error')
  }, [])

  const selection = useCallback(() => {
    triggerHaptic('selection')
  }, [])

  return {
    isEnabled,
    isPWA,
    vibrate,
    lightTap,
    mediumTap,
    heavyTap,
    success,
    warning,
    error,
    selection,
  }
}

/**
 * Standalone function for use outside of React components
 * 
 * @example
 * ```ts
 * import { haptic } from '@/hooks/use-haptics'
 * 
 * haptic('success')
 * ```
 */
export const haptic = triggerHaptic

