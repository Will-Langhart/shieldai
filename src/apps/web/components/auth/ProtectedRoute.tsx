import React, { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { LoginForm } from './LoginForm'
import { SignUpForm } from './SignUpForm'
import LoadingSpinner from '../common/LoadingSpinner'

interface ProtectedRouteProps {
  children: React.ReactNode
  /** One line telling a signed-out visitor what signing in unlocks here. */
  reason?: string
}

export function ProtectedRoute({ children, reason }: ProtectedRouteProps) {
  const { user, loading } = useAuth()
  const [view, setView] = useState<'login' | 'signup'>('login')

  if (loading) {
    return (
      <div className="min-h-screen bg-shield-canvas flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-shield-canvas flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-shield-edge bg-shield-panel shadow-2xl">
          <div className="flex items-center gap-2 px-6 pt-6 pb-4">
            <img src="/logo.png" alt="" className="h-8 w-8 rounded-lg" />
            <span className="font-serif font-semibold text-shield-fg">Shield AI</span>
          </div>
          {reason && <p className="-mt-1 px-6 pb-4 text-sm text-shield-muted">{reason}</p>}

          <div className="mx-6 mb-6 flex rounded-lg border border-shield-edge bg-shield-canvas p-1">
            <button
              onClick={() => setView('login')}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                view === 'login'
                  ? 'bg-shield-brand text-shield-on-brand shadow-shield-glow-sm'
                  : 'text-shield-muted hover:text-shield-fg'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setView('signup')}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                view === 'signup'
                  ? 'bg-shield-brand text-shield-on-brand shadow-shield-glow-sm'
                  : 'text-shield-muted hover:text-shield-fg'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="px-6 pb-6">
            {view === 'login' ? (
              <LoginForm onSuccess={() => {}} onSwitchToSignUp={() => setView('signup')} />
            ) : (
              <SignUpForm onSwitchToLogin={() => setView('login')} />
            )}
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
