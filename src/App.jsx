import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { supabase } from './supabase.js'

const AdminPanel = lazy(() => import('./AdminPanel.jsx'))
const UserLoans = lazy(() => import('./Loans.jsx').then((module) => ({ default: module.UserLoans })))
const LoanCatalog = lazy(() => import('./Loans.jsx').then((module) => ({ default: module.LoanCatalog })))

function Login({ signedOut }) {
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

function SignOut() {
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

function AccountRoutes({ user }) {
  const [search, setSearch] = useState('')
  const [queryClient] = useState(() => new QueryClient())
  const [profile, setProfile] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const { data, error } = await supabase.from('perfis')
          .select('perfil')
          .eq('user_id', user.id)
          .abortSignal(controller.signal)
          .maybeSingle()

        if (error) throw error
        if (controller.signal.aborted) return

        if (data?.perfil === 'administrador' || data?.perfil === 'usuario') {
          setProfile({ status: 'ready', role: data.perfil })
        } else {
          setProfile({ status: 'error', message: 'Perfil indisponível. Verifique se o esquema foi aplicado no Supabase.' })
        }
      } catch {
        if (!controller.signal.aborted) {
          setProfile({ status: 'error', message: 'Não foi possível carregar seu perfil. Tente novamente.' })
        }
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [user.id, attempt])

  function retryProfile() {
    setProfile({ status: 'loading' })
    setAttempt((current) => current + 1)
  }

  if (profile.status === 'loading') {
    return (
      <AuthFrame>
        <h1 role="status">Carregando perfil…</h1>
        <SignOut />
      </AuthFrame>
    )
  }

  if (profile.status === 'error') {
    return (
      <AuthFrame>
        <h1>Perfil indisponível</h1>
        <p className="error" role="alert">{profile.message}</p>
        <p><button type="button" onClick={retryProfile}>Tentar novamente</button></p>
        <SignOut />
      </AuthFrame>
    )
  }

  const isAdmin = profile.role === 'administrador'

  return (
    <QueryClientProvider client={queryClient}>
      <Header user={user} isAdmin={isAdmin} search={search} onSearch={setSearch} />
      <main className="container workspace">
        <Suspense fallback={<p className="surface" role="status">Carregando…</p>}>
          <Routes>
            <Route path="/" element={<LoanCatalog search={search} canRequest={!isAdmin} />} />
            <Route path="/meus-emprestimos" element={isAdmin
              ? <Navigate to="/admin?secao=emprestimos" replace />
              : <UserLoans userId={user.id} />}
            />
            <Route path="/admin" element={isAdmin ? <AdminPanel /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </QueryClientProvider>
  )
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.7 6.3a5 5 0 0 0-6.4 6.4l-5 5a2 2 0 0 0 2.8 2.8l5-5a5 5 0 0 0 6.4-6.4l-3.2 3.2-2.8-2.8z" />
        </svg>
      </span>
      <span><strong>Alugaqui</strong><small>Empréstimo de ferramentas</small></span>
    </div>
  )
}

function Header({ user, isAdmin, search, onSearch }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  function submitSearch(event) {
    event.preventDefault()
    navigate('/')
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-grid">
          <Link className="brand-link" to="/"><Brand /></Link>
          <form className="header-search" role="search" onSubmit={submitSearch}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" />
            </svg>
            <input
              type="search"
              aria-label="Buscar ferramenta"
              placeholder="Buscar ferramenta"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
            />
            {pathname !== '/' && <button type="submit">Buscar</button>}
          </form>
          <div className="account">
            <div className="account-info">
              <strong>{isAdmin ? 'Administrador' : 'Usuário'}</strong>
              <span title={user.email}>{user.email}</span>
            </div>
            <SignOut />
          </div>
        </div>
      </header>
      <nav className="site-nav" aria-label="Navegação principal">
        <div className="container nav-links">
          <NavLink to="/" end>Catálogo</NavLink>
          {isAdmin
            ? <NavLink to="/admin">Painel administrativo</NavLink>
            : <NavLink to="/meus-emprestimos">Meus empréstimos</NavLink>}
        </div>
      </nav>
    </>
  )
}

function AuthFrame({ children }) {
  return (
    <>
      <header className="site-header"><div className="container auth-header"><Brand /></div></header>
      <main className="auth-page"><section className="surface auth-card">{children}</section></main>
    </>
  )
}
function AuthRoutes() {
  const [session, setSession] = useState(undefined)
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'SIGNED_OUT') setSignedOut(true)
      if (nextSession) setSignedOut(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) {
    return <AuthFrame><h1 role="status">Verificando sessão…</h1></AuthFrame>
  }

  return (
    <Routes>
      <Route path="/login" element={session
        ? <Navigate to="/" replace />
        : <AuthFrame><Login signedOut={signedOut} /></AuthFrame>}
      />
      <Route path="*" element={session
        ? <AccountRoutes key={session.user.id} user={session.user} />
        : <Navigate to="/login" replace />}
      />    </Routes>
  )
}

export default function App() {
  if (supabase) {
    return <BrowserRouter><AuthRoutes /></BrowserRouter>
  }

  return (
    <AuthFrame>
      <h1>Configuração do Supabase</h1>
      <p className="error" role="alert">
        Copie <code>.env.example</code> para <code>.env.local</code> e preencha
        {' '}<code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>
        {' '}com os valores do seu projeto. Depois, reinicie o Vite.
      </p>
    </AuthFrame>
  )
}
