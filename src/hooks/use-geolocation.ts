'use client'

import { useState, useEffect, useCallback } from 'react'

interface GeolocationState {
  latitude: number
  longitude: number
  city: string
  loading: boolean
  error: string | null
}

// Default location: Gent, Belgium
const DEFAULT_LOCATION = {
  latitude: 51.0543,
  longitude: 3.7174,
  city: 'Gent',
}

const GOOGLE_GEOCODING_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_GEOCODING_API_KEY

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    ...DEFAULT_LOCATION,
    loading: true,
    error: null,
  })

  const reverseGeocode = useCallback(async (lat: number, lng: number): Promise<string> => {
    try {
      // Try Google Geocoding API if key is available
      if (GOOGLE_GEOCODING_API_KEY) {
        const response = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_GEOCODING_API_KEY}&result_type=locality`
        )
        const data = await response.json()
        
        if (data.results && data.results.length > 0) {
          // Find the locality (city) component
          for (const result of data.results) {
            for (const component of result.address_components) {
              if (component.types.includes('locality')) {
                return component.long_name
              }
            }
          }
        }
      }
      
      // Fallback: Use Nominatim (OpenStreetMap) - free, no API key needed
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10`,
        {
          headers: {
            'User-Agent': 'LPQ-Inventory-App/1.0',
          },
        }
      )
      const data = await response.json()
      
      if (data.address) {
        return data.address.city || data.address.town || data.address.municipality || data.address.village || DEFAULT_LOCATION.city
      }
      
      return DEFAULT_LOCATION.city
    } catch (error) {
      console.error('Reverse geocoding error:', error)
      return DEFAULT_LOCATION.city
    }
  }, [])

  const getLocation = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }))

    // Check if geolocation is supported
    if (typeof window === 'undefined' || !navigator.geolocation) {
      console.log('Geolocation not supported, using default location: Gent')
      setState({
        ...DEFAULT_LOCATION,
        loading: false,
        error: null, // Not an error, just using default
      })
      return
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 5000, // Reduced timeout
          maximumAge: 600000, // Cache for 10 minutes
        })
      })

      const { latitude, longitude } = position.coords
      const city = await reverseGeocode(latitude, longitude)

      setState({
        latitude,
        longitude,
        city,
        loading: false,
        error: null,
      })
    } catch (error) {
      // On any error, use default location (Gent)
      console.log('Geolocation failed, using fallback location:', error)
      
      setState({
        ...DEFAULT_LOCATION,
        loading: false,
        error: null, // Don't show error to user, just use default
      })
    }
  }, [reverseGeocode])

  useEffect(() => {
    getLocation()
  }, [getLocation])

  return {
    ...state,
    refresh: getLocation,
  }
}
