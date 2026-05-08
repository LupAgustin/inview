import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import AuthLayout from '../../components/layout/AuthLayout'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import toast from 'react-hot-toast'

export default function SignupPage() {
  const navigate = useNavigate()
  const [agencyName, setAgencyName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{
    agencyName?: string
    email?: string
    password?: string
  }>({})

  const validate = (): boolean => {
    const e: typeof errors = {}
    if (!agencyName.trim()) e.agencyName = 'Agency name is required'
    if (!email.trim()) e.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email address'
    if (!password) e.password = 'Password is required'
    else if (password.length < 8) e.password = 'Password must be at least 8 characters'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      // 1. Create auth user
      const { data, error: signupError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { agency_name: agencyName },
        },
      })

      if (signupError) throw signupError
      if (!data.user) throw new Error('Account creation failed')

      // 2. Create agency record (RLS insert policy uses auth.uid())
      const { error: agencyError } = await supabase.from('agencies').insert({
        name: agencyName,
        owner_id: data.user.id,
        plan: 'free',
      })

      if (agencyError) throw agencyError

      toast.success('Account created! Welcome to InView.')
      navigate('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong'
      // Sanitize Supabase-specific messages for UX
      if (message.includes('already registered')) {
        toast.error('An account with this email already exists')
      } else {
        toast.error('Sign up failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start showcasing properties with immersive tours">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Agency name"
          type="text"
          autoComplete="organization"
          placeholder="e.g. Sunrise Realty Group"
          value={agencyName}
          onChange={(e) => setAgencyName(e.target.value)}
          error={errors.agencyName}
          required
        />
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint="Minimum 8 characters"
          required
        />

        <Button type="submit" loading={loading} className="w-full mt-2">
          Create account
        </Button>
      </form>

      <p className="text-center text-sm text-gray-500 mt-6">
        Already have an account?{' '}
        <Link to="/login" className="text-brand-600 font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
