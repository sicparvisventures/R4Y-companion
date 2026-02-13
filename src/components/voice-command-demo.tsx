'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { Mic, MicOff, Loader2, Check, X } from 'lucide-react'

interface VoiceCommandDemoProps {
  products: Array<{ id: string; name: string }>
  onCommand: (productId: string, field: 'stock_actual' | 'stock_par_min', value: number) => void
  disabled?: boolean
}

// Type for Web Speech API
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList
  resultIndex: number
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string
  message?: string
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition
    webkitSpeechRecognition: new () => SpeechRecognition
  }
}

// Simple local command parser for demo
function parseCommand(
  transcript: string,
  products: Array<{ id: string; name: string }>
): { productId: string; field: 'stock_actual' | 'stock_par_min'; value: number } | null {
  const text = transcript.toLowerCase()
  
  // Number word mapping
  const numberWords: Record<string, number> = {
    'nul': 0, 'een': 1, 'twee': 2, 'drie': 3, 'vier': 4,
    'vijf': 5, 'zes': 6, 'zeven': 7, 'acht': 8, 'negen': 9,
    'tien': 10, 'elf': 11, 'twaalf': 12, 'dertien': 13, 'veertien': 14,
    'vijftien': 15, 'zestien': 16, 'zeventien': 17, 'achttien': 18, 'negentien': 19,
    'twintig': 20, 'dertig': 30, 'veertig': 40, 'vijftig': 50,
    'zestig': 60, 'zeventig': 70, 'tachtig': 80, 'negentig': 90,
    'honderd': 100,
  }

  // Find the number in the transcript
  let value: number | null = null
  
  // Try to find a numeric value first
  const numMatch = text.match(/\d+/)
  if (numMatch) {
    value = parseInt(numMatch[0], 10)
  } else {
    // Try word numbers
    for (const [word, num] of Object.entries(numberWords)) {
      if (text.includes(word)) {
        value = num
        break
      }
    }
  }

  if (value === null) return null

  // Determine field
  const isParLevel = text.includes('par') || text.includes('minimum') || text.includes('min')
  const field: 'stock_actual' | 'stock_par_min' = isParLevel ? 'stock_par_min' : 'stock_actual'

  // Find matching product
  let matchedProduct: { id: string; name: string } | null = null
  for (const product of products) {
    const productNameLower = product.name.toLowerCase()
    if (text.includes(productNameLower) || productNameLower.split(' ').some(word => text.includes(word))) {
      matchedProduct = product
      break
    }
  }

  if (!matchedProduct) return null

  return { productId: matchedProduct.id, field, value }
}

export function VoiceCommandDemo({ products, onCommand, disabled }: VoiceCommandDemoProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [isListening, setIsListening] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [showFeedback, setShowFeedback] = useState(false)
  const [feedbackType, setFeedbackType] = useState<'success' | 'error'>('success')
  const [isSupported, setIsSupported] = useState(false)
  const recognitionRef = useRef<SpeechRecognition | null>(null)

  // Check for browser support on mount (client-side only to avoid hydration mismatch)
  useEffect(() => {
    setIsSupported(
      typeof window !== 'undefined' && 
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
    )
  }, [])

  // Initialize speech recognition
  useEffect(() => {
    if (!isSupported) return

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = 'nl-NL' // Dutch language

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const current = event.resultIndex
      const result = event.results[current]
      const transcriptText = result[0].transcript
      
      setTranscript(transcriptText)
      
      // If this is a final result, process it
      if (result.isFinal) {
        handleFinalTranscript(transcriptText)
      }
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error:', event.error)
      setIsListening(false)
      
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        showError('Spraakherkenning mislukt')
        setFeedbackType('error')
        setShowFeedback(true)
        setTimeout(() => setShowFeedback(false), 2000)
      }
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognitionRef.current = recognition

    return () => {
      recognition.abort()
    }
  }, [isSupported, showError])

  const handleFinalTranscript = useCallback(async (text: string) => {
    if (!text.trim()) return

    setIsProcessing(true)
    showLoading('Verwerken...')

    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 500))

    try {
      const parsed = parseCommand(text, products)
      
      if (parsed) {
        onCommand(parsed.productId, parsed.field, parsed.value)
        setFeedbackType('success')
        showSuccess('Commando uitgevoerd')
      } else {
        setFeedbackType('error')
        showError('Commando niet begrepen')
      }
    } catch (error) {
      setFeedbackType('error')
      showError('Commando mislukt')
    } finally {
      setIsProcessing(false)
      setShowFeedback(true)
      setTimeout(() => {
        setShowFeedback(false)
        setTranscript('')
      }, 2000)
    }
  }, [products, onCommand, showLoading, showSuccess, showError])

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) return

    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      setTranscript('')
      setShowFeedback(false)
      recognitionRef.current.start()
      setIsListening(true)
    }
  }, [isListening])

  if (!isSupported) {
    return null // Don't render if not supported
  }

  return (
    <div className="relative">
      {/* Main button */}
      <motion.button
        onClick={toggleListening}
        disabled={disabled || isProcessing}
        whileTap={{ scale: 0.95 }}
        className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-all ${
          isListening 
            ? 'bg-accent text-white shadow-lg shadow-accent/30' 
            : 'bg-primary/5 text-primary hover:bg-primary/10'
        } ${disabled || isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {isProcessing ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : isListening ? (
          <MicOff className="w-5 h-5" />
        ) : (
          <Mic className="w-5 h-5" />
        )}

        {/* Listening animation */}
        <AnimatePresence>
          {isListening && (
            <>
              <motion.span
                initial={{ scale: 1, opacity: 0.5 }}
                animate={{ scale: 1.5, opacity: 0 }}
                transition={{ duration: 1, repeat: Infinity }}
                className="absolute inset-0 rounded-full bg-accent"
              />
              <motion.span
                initial={{ scale: 1, opacity: 0.3 }}
                animate={{ scale: 2, opacity: 0 }}
                transition={{ duration: 1, repeat: Infinity, delay: 0.3 }}
                className="absolute inset-0 rounded-full bg-accent"
              />
            </>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Transcript bubble */}
      <AnimatePresence>
        {(isListening || showFeedback) && transcript && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute bottom-full mb-2 right-0 min-w-[200px] max-w-[280px]"
          >
            <div className={`rounded-2xl px-4 py-3 shadow-lg ${
              showFeedback 
                ? feedbackType === 'success' 
                  ? 'bg-green-500 text-white' 
                  : 'bg-red-500 text-white'
                : 'bg-primary text-white'
            }`}>
              <div className="flex items-start gap-2">
                {showFeedback && (
                  <span className="flex-shrink-0 mt-0.5">
                    {feedbackType === 'success' ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <X className="w-4 h-4" />
                    )}
                  </span>
                )}
                <p className="text-sm leading-relaxed">
                  {transcript}
                </p>
              </div>
            </div>
            {/* Arrow */}
            <div className={`absolute -bottom-1 right-5 w-3 h-3 rotate-45 ${
              showFeedback 
                ? feedbackType === 'success' 
                  ? 'bg-green-500' 
                  : 'bg-red-500'
                : 'bg-primary'
            }`} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hint text */}
      <AnimatePresence>
        {isListening && !transcript && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute bottom-full mb-2 right-0 whitespace-nowrap"
          >
            <div className="bg-primary/90 text-white text-xs px-3 py-2 rounded-lg">
              Spreek nu...
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

