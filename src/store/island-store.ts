'use client'

import { create } from 'zustand'

export type IslandState = 'idle' | 'loading' | 'success' | 'error' | 'offline'

export interface IslandContent {
  state: IslandState
  message: string
}

interface IslandStore {
  isExpanded: boolean
  content: IslandContent
  isOffline: boolean
  setContent: (content: IslandContent) => void
  showLoading: (message: string) => void
  showSuccess: (message: string) => void
  showError: (message: string) => void
  showOffline: () => void
  hideOffline: () => void
  hide: () => void
}

export const useIslandStore = create<IslandStore>((set, get) => ({
  isExpanded: false,
  content: {
    state: 'idle',
    message: '',
  },
  isOffline: false,
  
  setContent: (content) => set({ 
    isExpanded: content.state !== 'idle', 
    content 
  }),
  
  showLoading: (message) => set({ 
    isExpanded: true, 
    content: { state: 'loading', message } 
  }),
  
  showSuccess: (message) => {
    set({ 
      isExpanded: true, 
      content: { state: 'success', message } 
    })
    // Auto-hide after 2 seconds (unless offline)
    setTimeout(() => {
      const { isOffline } = get()
      if (!isOffline) {
        set({ 
          isExpanded: false, 
          content: { state: 'idle', message: '' } 
        })
      } else {
        // Return to offline state
        set({
          isExpanded: true,
          content: { state: 'offline', message: 'Geen verbinding' }
        })
      }
    }, 2000)
  },
  
  showError: (message) => {
    set({ 
      isExpanded: true, 
      content: { state: 'error', message } 
    })
    // Auto-hide after 3 seconds (unless offline)
    setTimeout(() => {
      const { isOffline } = get()
      if (!isOffline) {
        set({ 
          isExpanded: false, 
          content: { state: 'idle', message: '' } 
        })
      } else {
        // Return to offline state
        set({
          isExpanded: true,
          content: { state: 'offline', message: 'Geen verbinding' }
        })
      }
    }, 3000)
  },

  showOffline: () => {
    set({
      isExpanded: true,
      isOffline: true,
      content: { state: 'offline', message: 'Geen verbinding' }
    })
  },

  hideOffline: () => {
    set({
      isExpanded: false,
      isOffline: false,
      content: { state: 'idle', message: '' }
    })
  },
  
  hide: () => set({ 
    isExpanded: false, 
    content: { state: 'idle', message: '' } 
  }),
}))
