import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function configureSupabase() {
  if (!url || !key || url === 'https://seu-projeto.supabase.co' || key === 'sb_publishable_sua_chave') {
    return null
  }

  try {
    return createClient(url, key)
  } catch {
    return null
  }
}

export const supabase = configureSupabase()
