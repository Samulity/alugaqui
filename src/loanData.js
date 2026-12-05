import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase.js'
import { toolsKey } from './catalogData.js'

export const loansKey = ['emprestimos']

export function useLoans(userId) {
  return useQuery({
    queryKey: [...loansKey, userId ?? 'admin'],
    queryFn: async ({ signal }) => {
      const query = supabase.from('emprestimos')
        .select('id_emprestimo, user_id, data_inicio, data_prevista, data_devolucao, status, ferramenta:ferramentas(nome, disponivel)')
        .order('id_emprestimo', { ascending: false })
        .abortSignal(signal)

      if (userId) query.eq('user_id', userId)

      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function useLoanAction(functionName) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params) => {
      const { error } = await supabase.rpc(functionName, params)
      if (error) throw error
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: loansKey }),
        queryClient.invalidateQueries({ queryKey: toolsKey }),
      ])
    },
  })
}

export function loanErrorMessage(error) {
  if (error.code === 'P0001' || error.code === '42501') return error.message
  if (error.code === '23505') return 'A ferramenta já tem um empréstimo ativo.'
  return 'Não foi possível concluir a ação. Tente novamente.'
}
