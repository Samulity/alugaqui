import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase.js'
import { Records } from './Catalog.jsx'

export function AdminSection({ title, editor, query, children, formMessage }) {
  const [record, setRecord] = useState(null)
  const [validationError, setValidationError] = useState('')
  const queryClient = useQueryClient()

  function refreshLists() {
    return Promise.all(editor.refreshKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  }

  const save = useMutation({
    mutationFn: async ({ values, id }) => {
      const table = supabase.from(editor.table)
      const write = id == null ? table.insert(values) : table.update(values).eq(editor.id, id)
      const { error } = await write.select(editor.id).single()
      if (error) throw error
    },
    onSuccess: refreshLists,
  })

  const remove = useMutation({
    mutationFn: async (id) => {
      const { data, error } = await supabase.from(editor.table)
        .delete()
        .eq(editor.id, id)
        .select(editor.id)
        .maybeSingle()

      if (error) throw error
      if (!data) throw new Error('Registro não encontrado ou sem permissão para excluir.')
    },
    onSuccess: async (_, id) => {
      if (record?.[editor.id] === id) {
        setRecord(null)
        setValidationError('')
        save.reset()
      }
      await refreshLists()
    },
  })

  const isWriting = save.isPending || remove.isPending

  function confirmRemoval(item, label) {
    if (!window.confirm(`Excluir ${label} permanentemente?`)) return
    remove.mutate(item[editor.id])
  }

  function selectRecord(nextRecord) {
    save.reset()
    setValidationError('')
    setRecord(nextRecord)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setValidationError('')

    let values
    try {
      values = editor.read(new FormData(form))
    } catch (error) {
      save.reset()
      setValidationError(error.message)
      return
    }

    try {
      await save.mutateAsync({ values, id: record?.[editor.id] })
      form.reset()
      setRecord(null)
    } catch {
      // O erro da mutação é exibido abaixo do formulário.
    }
  }

  return (
    <section className="workspace-section">
      <h2>{title}</h2>
      <div className="management-grid">
        <div>
          <h3>{record ? 'Editar' : 'Cadastrar'} {editor.label}</h3>
          {formMessage ? <p>{formMessage}</p> : (
            <form key={record?.[editor.id] ?? 'new'} onSubmit={handleSubmit} aria-busy={save.isPending}>
              <fieldset disabled={isWriting}>
                {children(record)}
                <div className="form-actions">
                  <button type="submit">{save.isPending ? 'Salvando…' : 'Salvar'}</button>
                  {record && <button className="secondary" type="button" onClick={() => selectRecord(null)}>Cancelar</button>}
                </div>
              </fieldset>
            </form>
          )}
          {validationError && <p className="error" role="alert">{validationError}</p>}
          {save.isError && <p className="error" role="alert">Não foi possível salvar. Tente novamente.</p>}
          {save.isSuccess && <p className="success" role="status">Alterações salvas.</p>}
        </div>
        <div>
          <h3>Registros cadastrados</h3>
          {remove.isPending && <p role="status">Excluindo registro…</p>}
          {remove.isError && (
            <p className="error" role="alert">
              {remove.error.code === '23503'
                ? (editor.linkedRecordMessage ?? 'Há registros vinculados que impedem a exclusão.')
                : 'Não foi possível excluir. Confira se o registro ainda existe e tente novamente.'}
            </p>
          )}
          {remove.isSuccess && <p className="success" role="status">Registro excluído.</p>}
          <Records query={query} empty={editor.empty}>
            {(item) => {
              const label = editor.itemLabel?.(item) ?? item.nome

              return (
                <li key={item[editor.id]}>
                  {editor.renderDetails(item)}
                  <div className="form-actions">
                    <button className="secondary" type="button" aria-label={`Editar ${label}`} disabled={isWriting || Boolean(formMessage)} onClick={() => selectRecord(item)}>
                      Editar
                    </button>
                    <button className="danger" type="button" aria-label={`Excluir ${label}`} disabled={isWriting} onClick={() => confirmRemoval(item, label)}>
                      Excluir
                    </button>
                  </div>
                </li>
              )
            }}
          </Records>
        </div>
      </div>
    </section>
  )
}
