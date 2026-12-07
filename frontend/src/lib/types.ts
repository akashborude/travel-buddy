// Mirrors backend/app/schemas. Keep in sync when the API changes.
export type Category = 'waterfall' | 'fort' | 'hill' | 'forest' | 'camping' | 'beach'
export type Difficulty = 'easy' | 'moderate' | 'difficult'
export type BatchStatus = 'open' | 'closed' | 'cancelled'
export type OrderStatus = 'PENDING_PAYMENT' | 'PAYMENT_SUBMITTED' | 'CONFIRMED' | 'EXPIRED' | 'REJECTED' | 'CANCELLED'
export type StorageMode = 'cloudinary' | 'local'

export interface ItineraryStop { label: string; time: string; altitude_m: number; note: string }
export interface NextBatch { is_this_weekend: boolean; id: number; start_date: string; end_date: string; price: number; seats_left: number }

export interface TrekSummary {
  id: number
  slug: string
  title: string
  tagline: string
  category: Category
  difficulty: Difficulty
  duration_label: string
  region: string
  base_price: number
  max_altitude_m: number | null
  lat: number | null
  lng: number | null
  cover_url: string
  is_featured: boolean
  is_archived: boolean
  next_batch: NextBatch | null
  upcoming_batches: number
}

export interface BatchPublic {
  is_this_weekend: boolean
  id: number
  trek_id: number
  start_date: string
  end_date: string
  price: number
  total_seats: number
  seats_left: number
  pickup_points: string[]
  notes: string
  status: BatchStatus
  is_past: boolean
  photo_count: number
  cover_url: string
}

/** A photo or video in the library. */
export interface MediaItem {
  id: number
  batch_id: number | null
  trek_id: number | null
  url: string
  public_id: string
  kind: 'image' | 'video'
  caption: string
  width: number | null
  height: number | null
  created_at: string | null
  trek_title: string
  trek_slug: string
  batch_label: string
  is_cover: boolean
}

export interface MediaPage {
  items: MediaItem[]
  total: number
  page: number
  page_size: number
  storage_mode: StorageMode
  storage_warning: string
}

export interface Experience {
  id: number
  trek_id: number
  batch_id: number | null
  name: string
  rating: number
  body: string
  approved: boolean
  created_at: string
}

export interface TrekDetail extends TrekSummary {
  start_point: string
  description: string
  highlights: string[]
  inclusions: string[]
  exclusions: string[]
  things_to_carry: string[]
  itinerary: ItineraryStop[]
  upcoming: BatchPublic[]
  past: BatchPublic[]
  experiences: Experience[]
  gallery: MediaItem[]
  rating_avg: number | null
  rating_count: number
}

export interface TrekMini { id: number; slug: string; title: string; category: Category; difficulty: Difficulty; duration_label: string; cover_url: string }
export interface BatchWithTrek extends BatchPublic { trek: TrekMini }
export interface BatchDetail extends BatchWithTrek { media: MediaItem[]; experiences: Experience[] }
export interface BatchAdmin extends BatchWithTrek { confirmed_pax: number; pending_pax: number }

export interface Participant { name: string; age: number; gender: '' | 'male' | 'female' | 'other' }

export interface OrderItemOut {
  discount_amount: number
  batch_id: number
  trek_title: string
  trek_slug: string
  start_date: string
  end_date: string
  pax: number
  unit_price: number
  subtotal: number
  pickup_point: string
  participants: Participant[]
}

export interface Booking {
  payment_provider: PaymentProviderName
  checkout: CheckoutInfo | null
  subtotal: number
  discount_amount: number
  coupon_code: string | null
  code: string
  public_token: string
  status: OrderStatus
  amount: number
  hold_expires_at: string
  created_at: string
  confirmed_at: string | null
  customer_name: string
  customer_email: string
  customer_phone_masked: string
  items: OrderItemOut[]
  upi_uri: string
  upi_id: string
  payee_name: string
  utr: string
}

export interface PaymentOut {
  provider_ref: string
  provider_status: string
  id: number
  method: string
  utr: string
  proof_url: string
  amount: number
  status: 'SUBMITTED' | 'VERIFIED' | 'REJECTED'
  created_at: string
}

export interface OrderAdmin {
  subtotal: number
  discount_amount: number
  coupon_code: string | null
  id: number
  code: string
  status: OrderStatus
  amount: number
  created_at: string
  hold_expires_at: string
  confirmed_at: string | null
  customer_name: string
  customer_email: string
  customer_phone: string
  emergency_contact_name: string
  emergency_contact_phone: string
  notes: string
  admin_note: string
  items: OrderItemOut[]
  payments: PaymentOut[]
  whatsapp_url: string
  public_url: string
}

export interface OrderPage { items: OrderAdmin[]; total: number; page: number; page_size: number }

export interface PublicConfig {
  business_name: string
  business_phone: string
  business_email: string
  upi_id: string
  upi_payee_name: string
  seat_hold_minutes: number
  max_pax_per_booking: number
  google_rating: number
  google_reviews: number
  payments_mode: 'manual_upi' | 'razorpay'
}

export interface PublicStats { happy_travellers: number; treks: number; batches_completed: number; google_rating: number; google_reviews: number; photos: number }

export interface Dashboard {
  leads_new: number
  pending_verification: number
  pending_payment: number
  upcoming_batches: number
  confirmed_this_month: number
  revenue_this_month: number
  travellers_this_month: number
  treks: number
  experiences_pending: number
  photos: number
}

export interface AdminUser { id: number; username: string }

export interface TrekInput {
  title: string
  slug: string
  tagline: string
  category: Category
  difficulty: Difficulty
  duration_label: string
  region: string
  start_point: string
  base_price: number
  max_altitude_m: number | null
  description: string
  highlights: string[]
  inclusions: string[]
  exclusions: string[]
  things_to_carry: string[]
  itinerary: ItineraryStop[]
  lat: number | null
  lng: number | null
  cover_url: string
  is_featured: boolean
}

// v1.2 API types. MERGE NOTE (Codex): append these to src/lib/types.ts (or re-export from it)
// and extend existing interfaces as listed at the bottom. Mirrors backend/app/schemas/growth.py.

export type LeadStatus = 'new' | 'contacted' | 'converted' | 'not_interested'
export type PaymentProviderName = 'manual' | 'youpi'

export interface LeadInput {
  name: string
  phone: string
  source?: string
  landing_path?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
}

export interface LeadCreated {
  id: number
  name: string
}

export interface LeadAdmin {
  id: number
  name: string
  phone: string
  source: string
  landing_path: string
  utm_source: string
  utm_medium: string
  utm_campaign: string
  utm_content: string
  visits: number
  status: LeadStatus
  admin_note: string
  created_at: string
  last_seen_at: string
  whatsapp_url: string
}

export interface LeadPage {
  items: LeadAdmin[]
  total: number
  page: number
  page_size: number
}

export interface CouponAdmin {
  id: number
  code: string
  description: string
  discount_type: 'percent'
  discount_value: number
  min_pax: number
  max_pax: number | null
  trek_id: number | null
  trek_title: string
  valid_from: string | null
  valid_until: string | null
  is_active: boolean
  max_uses: number | null
  max_discount_amount: number | null
  uses: number
}

export interface CouponInput {
  code: string
  description: string
  discount_value: number
  min_pax: number
  max_pax: number | null
  trek_id: number | null
  valid_from: string | null
  valid_until: string | null
  is_active: boolean
  max_uses: number | null
  max_discount_amount: number | null
}

export interface GroupOffer {
  code: string
  min_pax: number
  max_pax: number | null
  percent: number
  description: string
}

export interface QuoteItem {
  batch_id: number
  trek_title: string
  pax: number
  unit_price: number
  subtotal: number
  discount: number
  applied_code: string | null
}

export interface Quote {
  code: string
  valid: boolean
  message: string
  items: QuoteItem[]
  subtotal: number
  discount_amount: number
  total: number
}

export interface CheckoutInfo {
  provider: PaymentProviderName
  provider_ref: string
  checkout_url: string
  qr_payload: string
  expires_at: string | null
}

export interface PaymentStatusResponse {
  status: string
  provider: PaymentProviderName
  checkout: CheckoutInfo | null
}

export interface GatewayStatus {
  provider: PaymentProviderName
  configured: boolean
  last_webhook_at: string | null
  warning: string
}

