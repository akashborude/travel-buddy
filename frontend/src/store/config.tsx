import { configApi } from './configApi'
import type { PublicConfig } from '@/lib/types'

const FALLBACK: PublicConfig = {
  business_name: 'TravelBuddy Tours & Treks',
  business_phone: '919588622011',
  business_email: '',
  upi_id: '',
  upi_payee_name: 'TravelBuddy',
  seat_hold_minutes: 30,
  max_pax_per_booking: 20,
  google_rating: 4.9,
  google_reviews: 510,
  payments_mode: 'manual_upi',
}

export function useConfig() {
  const { data } = configApi.useGetConfigQuery()
  return data ?? FALLBACK
}

export function whatsappLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}

