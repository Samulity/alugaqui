import { loansKey } from './loanData.js'
import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase.js'
import { AdminSection } from './AdminSection.jsx'
import { readText } from './formFields.js'
import { maintenanceKey, toolsKey } from './catalogData.js'
import { maintenanceStatuses } from './equipmentStatus.js'

const costFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const editor = {
  table: 'manutencoes_ferramentas',
  id: 'id_manutencao_ferramenta',
  label: 'manutenção',
  empty: 'Nenhuma manutenção cadastrada.',
  refreshKeys: [maintenanceKey, toolsKey, loansKey],
  itemLabel: (record) => `manutenção de ${record.ferramenta.nome} em ${formatDate(record.data_manutencao)}`,
  read: (fields) => ({
    id_ferramenta: readText(fields, 'id_ferramenta'),
    descricao: readText(fields, 'descricao'),
    data_manutencao: readText(fields, 'data_manutencao'),
    custo: readText(fields, 'custo'),
    status: readText(fields, 'status'),
    status_para_revisao: null,
  }),
  renderDetails: (record) => (
    <div className="record-details">
      <strong>{record.ferramenta.nome}</strong>
      <span>{record.descricao}</span>
      <span>Data: {formatDate(record.data_manutencao)}</span>
      <span>Custo: {costFormatter.format(record.custo)}</span>
      <span>Status: {maintenanceStatuses[record.status] ?? record.status}</span>
      {record.status_para_revisao != null && <p className="error">Revise o status anterior: {JSON.stringify(record.status_para_revisao)}.</p>}
    </div>
  ),
}

function formatDate(value) {
  return value.split('-').reverse().join('/')
}

function MaintenanceFields({ record, tools }) {
  return (
    <>
      <label htmlFor="maintenance-tool">Ferramenta</label>
      <select id="maintenance-tool" name="id_ferramenta" required defaultValue={record?.id_ferramenta ?? ''}>
        <option value="" disabled>Selecione uma ferramenta</option>
        {tools.map((tool) => (
          <option key={tool.id_ferramenta} value={tool.id_ferramenta}>
            {tool.nome} ({tool.categoria.nome})
          </option>
        ))}
      </select>
      <label htmlFor="maintenance-description">Descrição</label>
      <textarea id="maintenance-description" name="descricao" rows="3" required defaultValue={record?.descricao ?? ''} />
      <label htmlFor="maintenance-date">Data da manutenção</label>
      <input id="maintenance-date" name="data_manutencao" type="date" required defaultValue={record?.data_manutencao} />
      <label htmlFor="maintenance-cost">Custo (R$)</label>
      <input id="maintenance-cost" name="custo" type="number" min="0" max="9999999999.99" step="0.01" required defaultValue={record?.custo ?? 0} />
      <label htmlFor="maintenance-status">Status</label>
      <select id="maintenance-status" name="status" required defaultValue={record?.status_para_revisao != null ? '' : (record?.status ?? 'agendada')}>
        <option value="" disabled>Selecione o status</option>
        {Object.entries(maintenanceStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      {record?.status_para_revisao != null && (
        <p className="error">Revise o status anterior: {JSON.stringify(record.status_para_revisao)}.</p>
      )}
    </>
  )
}

export function AdminMaintenance({ tools }) {
  const maintenance = useQuery({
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

  let formMessage = ''
  if (tools.isPending) formMessage = 'Carregando ferramentas…'
  else if (tools.isError) formMessage = 'Recarregue a lista de ferramentas para registrar manutenções.'
  else if (tools.data.length === 0) formMessage = 'Cadastre uma ferramenta para registrar manutenções.'

  return (
    <AdminSection title="Manutenções" editor={editor} query={maintenance} formMessage={formMessage}>
      {(record) => <MaintenanceFields record={record} tools={tools.data} />}
    </AdminSection>
  )
}
