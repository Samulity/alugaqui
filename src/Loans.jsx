import { useState } from 'react'
import Catalog, { Records } from './Catalog.jsx'
import { loanErrorMessage, useLoanAction, useLoans } from './loanData.js'

const statuses = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  recusado: 'Recusado',
  devolvido: 'Devolvido',
  cancelado: 'Cancelado',
}

function formatDate(value) {
  return value.split('-').reverse().join('/')
}

function LoanDetails({ loan, showBorrower }) {
  return (
    <div className="record-details">
      <strong>{loan.ferramenta?.nome ?? 'Ferramenta'}</strong>
      {showBorrower && <span>ID do solicitante: {loan.user_id}</span>}
      <span>Início: {formatDate(loan.data_inicio)}</span>
      <span>Devolução prevista: {formatDate(loan.data_prevista)}</span>
      {loan.data_devolucao && <span>Devolução registrada: {formatDate(loan.data_devolucao)}</span>}
      <span>Status: {statuses[loan.status] ?? loan.status}</span>
    </div>
  )
}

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

export function LoanCatalog({ search, canRequest }) {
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

export function UserLoans({ userId }) {
  const loans = useLoans(userId)

  return (
    <section className="workspace-section">
      <h1>Meus empréstimos</h1>
      <Records query={loans} empty="Você ainda não solicitou empréstimos.">
        {(loan) => (
          <li key={loan.id_emprestimo}>
            <LoanDetails loan={loan} />
          </li>
        )}
      </Records>
    </section>
  )
}

export function AdminLoans() {
  const loans = useLoans()
  const action = useLoanAction('gerenciar_emprestimo')

  function manageLoan(loan, choice) {
    action.mutate({ p_id_emprestimo: loan.id_emprestimo, p_acao: choice })
  }

  return (
    <section className="workspace-section">
      <h2>Pedidos de empréstimo</h2>
      {action.isPending && <p role="status">Atualizando empréstimo…</p>}
      {action.isError && <p className="error" role="alert">{loanErrorMessage(action.error)}</p>}
      {action.isSuccess && <p className="success" role="status">Empréstimo atualizado.</p>}
      <Records query={loans} empty="Nenhum pedido de empréstimo registrado.">
        {(loan) => (
          <li key={loan.id_emprestimo}>
            <LoanDetails loan={loan} showBorrower />
            {loan.status === 'pendente' && !loan.ferramenta?.disponivel && <p>Ferramenta indisponível para aprovação.</p>}
            {loan.status === 'pendente' && (
              <div className="form-actions">
                <button type="button" disabled={action.isPending || !loan.ferramenta?.disponivel} onClick={() => manageLoan(loan, 'aprovar')}>Aprovar</button>
                <button className="secondary" type="button" disabled={action.isPending} onClick={() => manageLoan(loan, 'recusar')}>Recusar</button>
              </div>
            )}
            {loan.status === 'aprovado' && (
              <button type="button" disabled={action.isPending} onClick={() => manageLoan(loan, 'devolver')}>Registrar devolução</button>
            )}
          </li>
        )}
      </Records>
    </section>
  )
}
