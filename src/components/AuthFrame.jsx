import Brand from './Brand.jsx'

export default function AuthFrame({ children }) {
  return (
    <>
      <header className="site-header"><div className="container auth-header"><Brand /></div></header>
      <main className="auth-page"><section className="surface auth-card">{children}</section></main>
    </>
  )
}
