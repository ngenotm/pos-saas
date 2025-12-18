"use client"

import { useLocaleContext } from '@/components/locale-provider'

export default function TestPage() {
  const { t, locale } = useLocaleContext()
  
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">{t('navigation.dashboard')}</h1>
      <div className="space-y-4">
        <p><strong>Current Language:</strong> {locale === 'en' ? '🇺🇸 English' : '🇮🇩 Bahasa Indonesia'}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          <div className="space-y-2">
            <h3 className="font-semibold text-lg">Navigation</h3>
            <p>• {t('navigation.products')}</p>
            <p>• {t('navigation.orders')}</p>
            <p>• {t('navigation.customers')}</p>
            <p>• {t('navigation.inventory')}</p>
            <p>• {t('navigation.employees')}</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-lg">Common Actions</h3>
            <p>• {t('common.save')}</p>
            <p>• {t('common.cancel')}</p>
            <p>• {t('common.edit')}</p>
            <p>• {t('common.delete')}</p>
            <p>• {t('common.add')}</p>
          </div>
        </div>
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-blue-800">
            <strong>💡 {t('common.success')}!</strong> Language switcher is now in the navbar (top right). 
            Try switching between English and Bahasa Indonesia using the dropdown in the header!
          </p>
        </div>
      </div>
    </div>
  )
}