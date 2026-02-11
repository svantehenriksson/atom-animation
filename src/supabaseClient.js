// Import the Supabase client factory.
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabaseConfig'

// Create a single Supabase client for interacting with your database.
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)

// Export the client for app-wide use.
export default supabase
