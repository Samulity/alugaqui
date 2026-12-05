import Records from './Records.jsx'
import LoanDetails from './LoanDetails.jsx'
import { loanErrorMessage, useLoanAction, useLoans } from '../api/loanData.js'

export default function AdminLoans() {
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
