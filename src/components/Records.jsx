export default function Records({ query, empty, children, className = '' }) {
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
