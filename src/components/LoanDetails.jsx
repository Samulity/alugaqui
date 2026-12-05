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

export default function LoanDetails({ loan, showBorrower }) {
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
