import { useEffect, useState } from 'react'
import supabase from '../supabaseClient'

// Render a Supabase magic-link login panel with logout.
function AuthPanel() {
  // Store the email input value.
  const [email, setEmail] = useState('')

  // Store the current session state.
  const [session, setSession] = useState(null)

  // Store the loading state for auth actions.
  const [isLoading, setIsLoading] = useState(false)

  // Store any status message for the user.
  const [statusMessage, setStatusMessage] = useState('')

  // Fetch the current session and subscribe to auth changes.
  useEffect(() => {
    // Define a helper to load the initial session.
    const loadSession = async () => {
      // Read the current session from Supabase.
      const { data, error } = await supabase.auth.getSession()
      if (error) {
        setStatusMessage('Unable to load session.')
        return
      }
      setSession(data.session)
    }

    // Run the session loader.
    loadSession()

    // Subscribe to auth changes for live updates.
    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession)
      }
    )

    // Clean up the subscription on unmount.
    return () => {
      subscription?.subscription?.unsubscribe()
    }
  }, [])

  // Send a magic-link login email.
  const handleLogin = async (event) => {
    // Prevent the default form submit behavior.
    event.preventDefault()

    // Guard against empty email submissions.
    if (!email) {
      setStatusMessage('Enter your email to receive a magic link.')
      return
    }

    // Send the magic-link request to Supabase.
    setIsLoading(true)
    setStatusMessage('')
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    })
    setIsLoading(false)

    // Report the result to the user.
    if (error) {
      setStatusMessage('Failed to send magic link.')
      return
    }
    setStatusMessage('Magic link sent. Check your inbox.')
  }

  // Log the current user out.
  const handleLogout = async () => {
    // Run the logout call.
    setIsLoading(true)
    setStatusMessage('')
    await supabase.auth.signOut()
    setIsLoading(false)
  }

  // Render the login form or session details.
  return (
    <div className="auth-panel">
      <span className="auth-title">User Login</span>
      {session ? (
        <div className="auth-session">
          <span className="auth-email">{session.user.email}</span>
          <button
            className="auth-button"
            type="button"
            onClick={handleLogout}
            disabled={isLoading}
          >
            Log out
          </button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleLogin}>
          <input
            className="auth-input"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isLoading}
            required
          />
          <button className="auth-button" type="submit" disabled={isLoading}>
            Send magic link
          </button>
        </form>
      )}
      {statusMessage ? <span className="auth-status">{statusMessage}</span> : null}
    </div>
  )
}

export default AuthPanel
