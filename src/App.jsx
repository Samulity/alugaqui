import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { supabase } from './api/supabase.js'
import AuthFrame from './components/AuthFrame.jsx'
import Header from './components/Header.jsx'
import SignOut from './components/SignOut.jsx'
import Login from './pages/Login.jsx'

const AdminPanel = lazy(() => import('./pages/AdminPanel.jsx'))
const UserLoans = lazy(() => import('./pages/UserLoans.jsx'))
const CatalogPage = lazy(() => import('./pages/CatalogPage.jsx'))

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
            <Route path="/" element={<CatalogPage search={search} canRequest={!isAdmin} />} />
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
