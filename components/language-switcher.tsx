"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { IconWorld } from "@tabler/icons-react"
import { useLocaleContext } from './locale-provider'

const languages = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'id', name: 'Bahasa Indonesia', flag: '🇮🇩' }
]

export function LanguageSwitcher() {
  const { locale, setLocale } = useLocaleContext()

  const handleLanguageChange = (newLocale: 'en' | 'id') => {
    setLocale(newLocale)
  }

  const currentLanguage = languages.find(lang => lang.code === locale)

  return (
    <Select value={locale} onValueChange={handleLanguageChange}>
      <SelectTrigger className="w-[140px] h-9">
        <IconWorld className="mr-2 h-4 w-4" />
        <SelectValue>
          {currentLanguage && (
            <span>
              <span className="mr-1">{currentLanguage.flag}</span>
              <span className="hidden sm:inline">{currentLanguage.name}</span>
              <span className="sm:hidden">{currentLanguage.code.toUpperCase()}</span>
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {languages.map((language) => (
          <SelectItem key={language.code} value={language.code}>
            <span className="mr-2">{language.flag}</span>
            {language.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}