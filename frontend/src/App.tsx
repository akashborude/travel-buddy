import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { PageLoader } from '@/components/ui/Feedback'
import Home from '@/pages/Home'

// Code-split everything except the home page so the first load stays small on mobile data.
const InstagramPage = lazy(() => import('@/pages/Instagram'))
const About = lazy(() => import('@/pages/About'))
const Team = lazy(() => import('@/pages/Team'))
const Privacy = lazy(() => import('@/pages/Privacy'))
const AdminCoupons = lazy(() => import('@/pages/admin/Coupons'))
const AdminLeads = lazy(() => import('@/pages/admin/Leads'))
const Treks = lazy(() => import('@/pages/Treks'))
const TrekDetail = lazy(() => import('@/pages/TrekDetail'))
const GoogleReviewsPage = lazy(() => import('@/pages/GoogleReviews'))
const Stories = lazy(() => import('@/pages/Stories'))
const BatchStory = lazy(() => import('@/pages/BatchStory'))
const PhotoWall = lazy(() => import('@/pages/PhotoWall'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const Booking = lazy(() => import('@/pages/Booking'))
const FindBooking = lazy(() => import('@/pages/FindBooking'))
const NotFound = lazy(() => import('@/pages/NotFound'))

const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'))
const AdminLogin = lazy(() => import('@/pages/admin/Login'))
const AdminDashboard = lazy(() => import('@/pages/admin/Dashboard'))
const AdminPayments = lazy(() => import('@/pages/admin/Payments'))
const AdminOrders = lazy(() => import('@/pages/admin/Orders'))
const AdminTreks = lazy(() => import('@/pages/admin/Treks'))
const AdminTrekEditor = lazy(() => import('@/pages/admin/TrekEditor'))
const AdminBatches = lazy(() => import('@/pages/admin/Batches'))
const AdminMedia = lazy(() => import('@/pages/admin/MediaLibrary'))
const AdminExperiences = lazy(() => import('@/pages/admin/Experiences'))

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="team" element={<Team />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="treks" element={<Treks />} />
          <Route path="treks/:slug" element={<TrekDetail />} />
          <Route path="instagram" element={<InstagramPage />} />
          <Route path="reviews" element={<GoogleReviewsPage />} />
          <Route path="stories" element={<Navigate to="/reviews" replace />} />
          <Route path="past-trips" element={<Stories />} />
          <Route path="stories/:id" element={<BatchStory />} />
          <Route path="gallery" element={<PhotoWall />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="booking/:token" element={<Booking />} />
          <Route path="find-booking" element={<FindBooking />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin/login" element={<AdminLogin />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="leads" element={<AdminLeads />} />
          <Route path="coupons" element={<AdminCoupons />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="treks" element={<AdminTreks />} />
          <Route path="treks/new" element={<AdminTrekEditor />} />
          <Route path="treks/:id" element={<AdminTrekEditor />} />
          <Route path="batches" element={<AdminBatches />} />
          <Route path="photos" element={<AdminMedia />} />
          <Route path="experiences" element={<AdminExperiences />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
