import supabase from '../supabaseClient'

// Store the local storage key for anonymous IDs.
const ANON_ID_STORAGE_KEY = 'atom_anon_id'

// Store the heartbeat cadence for session duration updates.
const HEARTBEAT_INTERVAL_MS = 30000

// Store the shared analytics runtime state.
const analyticsState = {
  anonId: null,
  sessionId: null,
  sessionStart: null,
  userId: null,
  heartbeatId: null,
  visibilityHandler: null,
  unloadHandler: null,
}

// Read or create a stable anonymous ID.
const getOrCreateAnonId = () => {
  // Read any cached value first.
  const existingId = localStorage.getItem(ANON_ID_STORAGE_KEY)
  if (existingId) {
    return existingId
  }

  // Create a new UUID and cache it for future visits.
  const newId = crypto.randomUUID()
  localStorage.setItem(ANON_ID_STORAGE_KEY, newId)
  return newId
}

// Load the current authenticated user ID if available.
const loadUserId = async () => {
  /* SUPABASE ANALYTICS START */
  /* SUPABASE ANALYTICS START */

  // Request the current session from Supabase.
  const { data, error } = await supabase.auth.getSession()
  if (error) {
    return null
  }

  // Return the user ID if a session exists.
  return data.session?.user?.id ?? null

  /* SUPABASE ANALYTICS END */
  /* SUPABASE ANALYTICS END */
}

// Create a new session row in Supabase.
const createSessionRow = async () => {
  /* SUPABASE ANALYTICS START */
  /* SUPABASE ANALYTICS START */

  // Insert a session row and return the generated ID.
  const { data, error } = await supabase
    .from('sessions')
    .insert({
      anon_id: analyticsState.anonId,
      user_id: analyticsState.userId,
    })
    .select('id, started_at')
    .single()

  // Exit if the session insert fails.
  if (error) {
    return null
  }

  // Store the server start time for duration tracking.
  analyticsState.sessionStart = new Date(data.started_at).getTime()
  return data.id

  /* SUPABASE ANALYTICS END */
  /* SUPABASE ANALYTICS END */
}

// Update the current session duration and last-seen time.
const updateSessionRow = async () => {
  /* SUPABASE ANALYTICS START */
  /* SUPABASE ANALYTICS START */

  // Skip updates if the session is not ready.
  if (!analyticsState.sessionId || !analyticsState.sessionStart) {
    return
  }

  // Calculate the current duration since session start.
  const now = Date.now()
  const durationMs = Math.max(0, now - analyticsState.sessionStart)

  // Persist the duration and last-seen timestamp.
  await supabase
    .from('sessions')
    .update({
      last_seen_at: new Date(now).toISOString(),
      duration_ms: durationMs,
      user_id: analyticsState.userId,
    })
    .eq('id', analyticsState.sessionId)

  /* SUPABASE ANALYTICS END */
  /* SUPABASE ANALYTICS END */
}

// Record a tracking event row.
const insertEventRow = async (eventType, eventData) => {
  /* SUPABASE ANALYTICS START */
  /* SUPABASE ANALYTICS START */

  // Skip events if the session is not ready.
  if (!analyticsState.sessionId) {
    return
  }

  // Insert the event payload into Supabase.
  await supabase.from('events').insert({
    session_id: analyticsState.sessionId,
    anon_id: analyticsState.anonId,
    user_id: analyticsState.userId,
    event_type: eventType,
    event_data: eventData,
  })

  /* SUPABASE ANALYTICS END */
  /* SUPABASE ANALYTICS END */
}

// Migrate anonymous events and sessions to the logged-in user ID.
const migrateAnonToUser = async (userId) => {
  /* SUPABASE ANALYTICS START */
  /* SUPABASE ANALYTICS START */

  // Skip migration if anon ID is missing.
  if (!analyticsState.anonId) {
    return
  }

  // Record the anon-to-user link for future auditing.
  await supabase.from('identity_links').upsert(
    {
      anon_id: analyticsState.anonId,
      user_id: userId,
    },
    { onConflict: 'anon_id,user_id' }
  )

  // Update sessions for this anonymous ID.
  await supabase
    .from('sessions')
    .update({ user_id: userId })
    .eq('anon_id', analyticsState.anonId)
    .is('user_id', null)

  // Update events for this anonymous ID.
  await supabase
    .from('events')
    .update({ user_id: userId })
    .eq('anon_id', analyticsState.anonId)
    .is('user_id', null)

  /* SUPABASE ANALYTICS END */
  /* SUPABASE ANALYTICS END */
}

// Initialize analytics listeners and create a session row.
export const initAnalytics = async () => {
  // Set the anonymous ID for the session.
  analyticsState.anonId = getOrCreateAnonId()

  // Load the authenticated user if available.
  analyticsState.userId = await loadUserId()

  // Create the session row and cache the ID.
  analyticsState.sessionId = await createSessionRow()

  // Start a heartbeat to update duration metrics.
  analyticsState.heartbeatId = window.setInterval(() => {
    updateSessionRow()
  }, HEARTBEAT_INTERVAL_MS)

  // Register a visibility handler for tab focus changes.
  analyticsState.visibilityHandler = () => {
    updateSessionRow()
  }
  document.addEventListener('visibilitychange', analyticsState.visibilityHandler)

  // Register a before-unload handler for final updates.
  analyticsState.unloadHandler = () => {
    updateSessionRow()
  }
  window.addEventListener('beforeunload', analyticsState.unloadHandler)

  /* SUPABASE ANALYTICS START */
  /* SUPABASE ANALYTICS START */

  // Subscribe to auth changes to migrate anonymous analytics.
  const { data: subscription } = supabase.auth.onAuthStateChange(
    async (_event, session) => {
      const nextUserId = session?.user?.id ?? null
      const shouldMigrate = nextUserId && nextUserId !== analyticsState.userId
      analyticsState.userId = nextUserId
      if (shouldMigrate) {
        await migrateAnonToUser(nextUserId)
      }
      updateSessionRow()
    }
  )

  /* SUPABASE ANALYTICS END */
  /* SUPABASE ANALYTICS END */

  // Provide a cleanup function for component unmount.
  return () => {
    if (analyticsState.heartbeatId) {
      window.clearInterval(analyticsState.heartbeatId)
      analyticsState.heartbeatId = null
    }
    if (analyticsState.visibilityHandler) {
      document.removeEventListener(
        'visibilitychange',
        analyticsState.visibilityHandler
      )
      analyticsState.visibilityHandler = null
    }
    if (analyticsState.unloadHandler) {
      window.removeEventListener('beforeunload', analyticsState.unloadHandler)
      analyticsState.unloadHandler = null
    }
    subscription?.subscription?.unsubscribe()
  }
}

// Track element changes as events in Supabase.
export const trackElementChange = (elementKey) => {
  // Record the element change event.
  insertEventRow('element_change', { element: elementKey })
}
