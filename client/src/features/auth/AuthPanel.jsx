import { useState } from 'react'
import { apiUrl } from '../../config/api'

function AuthPanel({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    setLoading(true)
    setError('')

    try {
      const endpoint =
        mode === 'login' ? '/api/auth/login' : '/api/auth/register'

      const body =
        mode === 'login'
          ? { email, password }
          : { username, email, password }

      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Authentication failed')
      }

      const { user, token } = result.data

      localStorage.setItem('krikbuzz_token', token)
      localStorage.setItem('krikbuzz_user', JSON.stringify(user))

      onAuthenticated(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel auth-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">KRIKBUZZ ACCOUNT</p>
          <h2>{mode === 'login' ? 'Welcome Back' : 'Join Krikbuzz'}</h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        {mode === 'register' && (
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            minLength={3}
            maxLength={24}
            required
          />
        )}

        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={8}
          maxLength={72}
          required
        />

        {error && <p className="ai-error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading
            ? 'Please wait...'
            : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
        </button>
      </form>

      <p className="auth-switch">
        {mode === 'login'
          ? "Don't have an account?"
          : 'Already registered?'}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login')
            setError('')
          }}
        >
          {mode === 'login' ? 'Register' : 'Sign In'}
        </button>
      </p>
    </section>
  )
}

export default AuthPanel