import { useState } from 'react'
import { supabase } from '../api/supabase.js'

export default function Login({ signedOut }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setPending(true)
    setError('')

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: fields.get('email').trim(),
        password: fields.get('password'),
      })

      if (authError) throw authError
    } catch (authError) {
      if (authError.code === 'invalid_credentials') {
        setError('E-mail ou senha incorretos.')
      } else if (authError.code === 'email_not_confirmed') {
        setError('Confirme seu e-mail antes de entrar.')
      } else {
        setError('Não foi possível entrar. Tente novamente.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <h1>Entrar</h1>
      <p>Acesse sua conta na plataforma.</p>
      {signedOut && !pending && !error && (
        <p className="success" role="status">Você saiu com sucesso.</p>
      )}
      <form onSubmit={handleSubmit} aria-busy={pending}>
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required disabled={pending} />
        <label htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required disabled={pending} />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={pending}>{pending ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </>
  )
}
