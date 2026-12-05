import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import Brand from './Brand.jsx'
import SignOut from './SignOut.jsx'

export default function Header({ user, isAdmin, search, onSearch }) {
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
