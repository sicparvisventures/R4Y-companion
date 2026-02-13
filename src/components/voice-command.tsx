'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useIslandStore } from '@/store/island-store'
import { Mic, MicOff, Loader2, Check, X } from 'lucide-react'

interface VoiceCommandProps {
  onTranscript: (transcript: string) => Promise<void>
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

export function VoiceCommand({ onTranscript, disabled }: VoiceCommandProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  const [isListening, setIsListening] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [showFeedback, setShowFeedback] = useState(false)
  const [feedbackType, setFeedbackType] = useState<'success' | 'error'>('success')
  const recognitionRef = useRef<SpeechRecognition | null>(null)

  // Check for browser support
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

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

    try {
      await onTranscript(text)
      setFeedbackType('success')
      showSuccess('Commando uitgevoerd')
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
  }, [onTranscript, showLoading, showSuccess, showError])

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

