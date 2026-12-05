import { useState } from 'react'
import Catalog from '../components/Catalog.jsx'
import { loanErrorMessage, useLoanAction } from '../api/loanData.js'

function LoanRequestForm({ onSubmit, onCancel, pending }) {
  const [startDate, setStartDate] = useState('')

  return (
    <form className="loan-request" onSubmit={onSubmit} aria-busy={pending}>
      <fieldset disabled={pending}>
        <legend>Datas do empréstimo</legend>
        <label>
          Início
          <input type="date" name="inicio" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>
          Devolução prevista
          <input type="date" name="prevista" min={startDate || undefined} required />
        </label>
        <div className="form-actions">
          <button type="submit">{pending ? 'Enviando…' : 'Enviar solicitação'}</button>
          <button className="secondary" type="button" onClick={onCancel}>Cancelar</button>
        </div>
      </fieldset>
    </form>
  )
}

export default function CatalogPage({ search, canRequest }) {
  const request = useLoanAction('solicitar_emprestimo')
  const [selectedTool, setSelectedTool] = useState(null)

  function selectTool(toolId) {
    request.reset()
    setSelectedTool(toolId)
  }

  async function submitRequest(event) {
    event.preventDefault()
    const dates = new FormData(event.currentTarget)

    try {
      await request.mutateAsync({
        p_id_ferramenta: selectedTool,
        p_data_inicio: dates.get('inicio'),
        p_data_prevista: dates.get('prevista'),
      })
      setSelectedTool(null)
    } catch {
      // O erro fica visível perto do catálogo, inclusive se a ferramenta sair da lista.
    }
  }

  function toolAction(tool) {
    if (!tool.disponivel) return null

    if (selectedTool === tool.id_ferramenta) {
      return <LoanRequestForm onSubmit={submitRequest} onCancel={() => selectTool(null)} pending={request.isPending} />
    }

    return (
      <button type="button" disabled={request.isPending} onClick={() => selectTool(tool.id_ferramenta)}>
        Solicitar empréstimo
      </button>
    )
  }

  return (
    <>
      <Catalog search={search} renderAction={canRequest ? toolAction : undefined} />
      {request.isError && <p className="error" role="alert">{loanErrorMessage(request.error)}</p>}
      {request.isSuccess && <p className="success" role="status">Solicitação enviada com status pendente.</p>}
    </>
  )
}
