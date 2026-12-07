import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/ui/Field'
import { api, errorMessage } from '@/lib/api'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/admin'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/admin/login', { username: username.trim().toLowerCase(), password })
      navigate(from.startsWith('/admin') && from !== '/admin/login' ? from : '/admin', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <Seo title="Admin Login | TravelBuddy" description="Sign in to the TravelBuddy administration area." noIndex />
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-6 shadow-paper">
        <Logo to="/" />
        <h1 className="font-display text-2xl font-bold">Admin login</h1>
        <TextInput label="Username" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <TextInput label="Password" required type="password" autoComplete="current-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && (
          <p className="text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Log in
        </Button>
      </form>
    </div>
  )
}
