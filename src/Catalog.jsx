import { useState } from 'react'
import { useCategories, useTools } from './catalogData.js'

import { toolStates } from './equipmentStatus.js'

export function Records({ query, empty, children, className = '' }) {
  if (query.isPending) return <p className="list-message" role="status">Carregando…</p>

  if (query.isError) {
    return (
      <div className="catalog-feedback">
        <p className="error" role="alert">Não foi possível carregar a lista.</p>
        <button type="button" onClick={() => query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? 'Carregando…' : 'Tentar novamente'}
        </button>
      </div>
    )
  }

  if (query.data.length === 0) return <p className="list-message" role="status">{empty}</p>

  return <ul className={`record-list ${className}`}>{query.data.map(children)}</ul>
}

export function ToolDetails({ tool }) {
  return (
    <div className="record-details">
      <strong>{tool.nome}</strong>
      <span>Categoria: {tool.categoria.nome}</span>
      <span>Estado: {toolStates[tool.estado] ?? tool.estado}</span>
      <span className={`availability ${tool.disponivel ? 'available' : 'unavailable'}`}>
        {tool.disponivel ? 'Disponível' : 'Indisponível'}
      </span>
    </div>
  )
}

function normalizeName(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

export default function Catalog({ search, renderAction }) {
  const tools = useTools(true)
  const categories = useCategories()
  const [selectedCategory, setSelectedCategory] = useState('')
  const activeCategories = (categories.data ?? []).filter((category) => category.ativo)
  const showCategory = activeCategories.length > 1
  const categoryId = showCategory && activeCategories.some((category) => String(category.id_categoria_ferramenta) === selectedCategory)
    ? selectedCategory
    : ''
  const name = normalizeName(search.trim())
  const filteredTools = (tools.data ?? []).filter((tool) =>
    normalizeName(tool.nome).includes(name) &&
    (!categoryId || String(tool.id_categoria_ferramenta) === categoryId),
  )

  return (
    <section className="workspace-section">
      <div className="section-heading">
        <h1>Catálogo de ferramentas</h1>
        {showCategory && (
          <div className="category-filter">
            <label htmlFor="catalog-category">Categoria</label>
            <select id="catalog-category" value={categoryId} onChange={(event) => setSelectedCategory(event.target.value)}>
              <option value="">Todas as categorias</option>
              {activeCategories.map((category) => (
                <option key={category.id_categoria_ferramenta} value={category.id_categoria_ferramenta}>{category.nome}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      <Records
        query={{ ...tools, data: filteredTools }}
        className="catalog-grid"
        empty={name || categoryId ? 'Nenhuma ferramenta encontrada com os filtros atuais.' : 'Nenhuma ferramenta em categorias ativas.'}
      >
        {(tool) => (
          <li key={tool.id_ferramenta}>
            <ToolDetails tool={tool} />
            {renderAction?.(tool)}
          </li>
        )}
      </Records>
    </section>
  )
}
