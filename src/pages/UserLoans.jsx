import Records from '../components/Records.jsx'
import LoanDetails from '../components/LoanDetails.jsx'
import { useLoans } from '../api/loanData.js'

export default function UserLoans({ userId }) {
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
