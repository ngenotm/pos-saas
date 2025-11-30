"use client"

import React, { createContext, useContext, useState, useEffect } from 'react'

// Import messages
import enMessages from '@/messages/en.json'
import idMessages from '@/messages/id.json'

const messages = {
  en: enMessages,
  id: idMessages,
}

type Locale = 'en' | 'id'

interface LocaleContextType {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: string, params?: Record<string, any>) => string
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined)

export function useLocaleContext() {
  const context = useContext(LocaleContext)
  if (!context) {
    throw new Error('useLocaleContext must be used within a LocaleProvider')
  }
  return context
}

// Simple translation function
function getTranslation(messages: any, key: string, params?: Record<string, any>): string {
  const keys = key.split('.')
  let value = messages
  
  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k]
    } else {
      return key // Return key if translation not found
    }
  }
  
  if (typeof value === 'string' && params) {
    return value.replace(/\{(\w+)\}/g, (match, paramKey) => {
      return params[paramKey]?.toString() || match
    })
  }
  
  return typeof value === 'string' ? value : key
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en')

  useEffect(() => {
    // Load locale from localStorage
    const savedLocale = localStorage.getItem('locale') as Locale
    if (savedLocale && ['en', 'id'].includes(savedLocale)) {
      setLocale(savedLocale)
    }
  }, [])

  const handleSetLocale = (newLocale: Locale) => {
    setLocale(newLocale)
    localStorage.setItem('locale', newLocale)
  }

  const t = (key: string, params?: Record<string, any>) => {
    return getTranslation(messages[locale], key, params)
  }

  const contextValue = {
    locale,
    setLocale: handleSetLocale,
    t,
  }

  return (
    <LocaleContext.Provider value={contextValue}>
      {children}
    </LocaleContext.Provider>
  )
}