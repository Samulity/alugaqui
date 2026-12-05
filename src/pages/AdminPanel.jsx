import { useSearchParams } from 'react-router-dom'
import AdminCatalog from '../components/AdminCatalog.jsx'
import AdminLoans from '../components/AdminLoans.jsx'

const sections = [
  ['categorias', 'Categorias'],
  ['ferramentas', 'Ferramentas'],
  ['manutencoes', 'Manutenções'],
  ['emprestimos', 'Empréstimos'],
]

export default function AdminPanel() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('secao')
  const active = sections.some(([id]) => id === requested) ? requested : 'categorias'

  return (
    <>
      <h1>Painel administrativo</h1>
      <nav className="admin-tabs" aria-label="Seções administrativas">
        {sections.map(([id, label]) => (
          <button type="button" key={id} aria-current={id === active ? 'page' : undefined} onClick={() => setParams({ secao: id })}>
            {label}
          </button>
        ))}
      </nav>
      {active === 'emprestimos' ? <AdminLoans /> : <AdminCatalog section={active} />}
    </>
  )
}
