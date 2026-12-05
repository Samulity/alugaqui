import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase.js'

export const categoriesKey = ['categorias']
export const toolsKey = ['ferramentas']

export function useCategories() {
  return useQuery({
    queryKey: categoriesKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('categorias_ferramentas')
        .select('id_categoria_ferramenta, nome, descricao, ativo')
        .order('nome')
        .abortSignal(signal)

      if (error) throw error
      return data
    },
  })
}

export function useTools(activeCategoriesOnly) {
  return useQuery({
    queryKey: [...toolsKey, activeCategoriesOnly],
    queryFn: async ({ signal }) => {
      const adminFields = activeCategoriesOnly ? '' : ', disponivel_admin, estado_para_revisao'
      const query = supabase.from('ferramentas')
        .select(`id_ferramenta, id_categoria_ferramenta, nome, estado, disponivel, categoria:categorias_ferramentas!inner(nome)${adminFields}`)
        .order('nome')
        .abortSignal(signal)

      if (activeCategoriesOnly) query.eq('categoria.ativo', true)

      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export const maintenanceKey = ['manutencoes']

export function useMaintenance() {
  return useQuery({
    queryKey: maintenanceKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('manutencoes_ferramentas')
        .select('id_manutencao_ferramenta, id_ferramenta, descricao, data_manutencao, custo, status, status_para_revisao, ferramenta:ferramentas(nome)')
        .order('data_manutencao', { ascending: false })
        .order('id_manutencao_ferramenta', { ascending: false })
        .abortSignal(signal)

      if (error) throw error
      return data
    },
  })
}
