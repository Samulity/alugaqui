import { useState } from 'react'
import { supabase } from '../api/supabase.js'

export default function SignOut() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleSignOut() {
    setPending(true)
    setError('')

    try {
      const { error: authError } = await supabase.auth.signOut({ scope: 'local' })
      if (authError) throw authError
    } catch {
      setError('Não foi possível sair. Tente novamente.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="sign-out" type="button" onClick={handleSignOut} disabled={pending}>
        {pending ? 'Saindo…' : 'Sair'}
      </button>
    </>
  )
}
