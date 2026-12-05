import { loansKey } from '../api/loanData.js'
import { toolStates } from '../utils/equipmentStatus.js'
import { categoriesKey, maintenanceKey, toolsKey, useCategories, useTools } from '../api/catalogData.js'
import ToolDetails from './ToolDetails.jsx'
import { AdminSection } from './AdminSection.jsx'
import { AdminMaintenance } from './AdminMaintenance.jsx'
import { readText } from '../utils/formFields.js'

function CategoryFields({ record }) {
  return (
    <>
      <label htmlFor="category-name">Nome</label>
      <input id="category-name" name="nome" required defaultValue={record?.nome} />
      <label htmlFor="category-description">Descrição</label>
      <textarea id="category-description" name="descricao" rows="3" defaultValue={record?.descricao ?? ''} />
      <label className="checkbox">
        <input name="ativo" type="checkbox" defaultChecked={record?.ativo ?? true} />
        Categoria ativa
      </label>
    </>
  )
}

function ToolFields({ record, categories }) {
  return (
    <>
      <label htmlFor="tool-category">Categoria</label>
      <select id="tool-category" name="id_categoria_ferramenta" required defaultValue={record?.id_categoria_ferramenta ?? ''}>
        <option value="" disabled>Selecione uma categoria</option>
        {categories.map((category) => (
          <option key={category.id_categoria_ferramenta} value={category.id_categoria_ferramenta}>
            {category.nome}{category.ativo ? '' : ' (inativa)'}
          </option>
        ))}
      </select>
      <label htmlFor="tool-name">Nome</label>
      <input id="tool-name" name="nome" required defaultValue={record?.nome} />
      <label htmlFor="tool-condition">Estado</label>
      <select id="tool-condition" name="estado" required defaultValue={record?.estado_para_revisao != null ? '' : (record?.estado ?? 'bom_estado')}>
        <option value="" disabled>Selecione o estado</option>
        {Object.entries(toolStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      {record?.estado_para_revisao != null && (
        <p className="error">Revise o estado anterior: {JSON.stringify(record.estado_para_revisao)}.</p>
      )}
      <label className="checkbox">
        <input name="disponivel_admin" type="checkbox" defaultChecked={record?.disponivel_admin ?? true} />
        Disponível para empréstimo
      </label>
    </>
  )
}

const categoryEditor = {
  table: 'categorias_ferramentas',
  refreshKeys: [categoriesKey, toolsKey],
  id: 'id_categoria_ferramenta',
  label: 'categoria',
  empty: 'Nenhuma categoria cadastrada.',
  linkedRecordMessage: 'A categoria não pode ser excluída porque tem ferramentas vinculadas.',
  read: (fields) => ({
    nome: readText(fields, 'nome'),
    descricao: fields.get('descricao').trim() || null,
    ativo: fields.has('ativo'),
  }),
  renderDetails: (record) => (
    <div className="record-details">
      <strong>{record.nome}</strong>
      {record.descricao && <span>{record.descricao}</span>}
      <span>{record.ativo ? 'Ativa' : 'Inativa'}</span>
    </div>
  ),
}

const toolEditor = {
  table: 'ferramentas',
  refreshKeys: [categoriesKey, toolsKey, maintenanceKey, loansKey],
  id: 'id_ferramenta',
  label: 'ferramenta',
  empty: 'Nenhuma ferramenta cadastrada.',
  linkedRecordMessage: 'A ferramenta não pode ser excluída porque tem empréstimos ou manutenções vinculados.',
  read: (fields) => ({
    id_categoria_ferramenta: readText(fields, 'id_categoria_ferramenta'),
    nome: readText(fields, 'nome'),
    estado: readText(fields, 'estado'),
    disponivel_admin: fields.has('disponivel_admin'),
    estado_para_revisao: null,
  }),
  renderDetails: (record) => (
    <>
      <ToolDetails tool={record} />
      {record.estado_para_revisao != null && <p className="error">Revise o estado anterior: {JSON.stringify(record.estado_para_revisao)}.</p>}
    </>
  ),
}

export default function AdminCatalog({ section }) {
  const categories = useCategories()
  const tools = useTools(false)
  let toolFormMessage = ''

  if (categories.isPending) toolFormMessage = 'Carregando categorias…'
  else if (categories.isError) toolFormMessage = 'Recarregue a lista de categorias para editar ferramentas.'
  else if (categories.data.length === 0) toolFormMessage = 'Cadastre uma categoria para adicionar ferramentas.'

  if (section === 'categorias') {
    return (
      <AdminSection key="categorias" title="Categorias" editor={categoryEditor} query={categories}>
        {(record) => <CategoryFields record={record} />}
      </AdminSection>
    )
  }

  if (section === 'ferramentas') {
    return (
      <AdminSection key="ferramentas" title="Ferramentas" editor={toolEditor} query={tools} formMessage={toolFormMessage}>
        {(record) => <ToolFields record={record} categories={categories.data} />}
      </AdminSection>
    )
  }

  return <AdminMaintenance tools={tools} />
}
