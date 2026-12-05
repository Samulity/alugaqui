import { supabase } from './supabase.js'

export async function saveRecord(tableName, idColumn, values, id) {
  const table = supabase.from(tableName)
  const write = id == null ? table.insert(values) : table.update(values).eq(idColumn, id)
  const { error } = await write.select(idColumn).single()
  if (error) throw error
}

export async function removeRecord(tableName, idColumn, id) {
  const { data, error } = await supabase.from(tableName)
    .delete()
    .eq(idColumn, id)
    .select(idColumn)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Registro não encontrado ou sem permissão para excluir.')
}
