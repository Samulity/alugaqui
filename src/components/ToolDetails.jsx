import { toolStates } from '../utils/equipmentStatus.js'

export default function ToolDetails({ tool }) {
  return (
    <div className="record-details">
      <strong>{tool.nome}</strong>
      <span>Categoria: {tool.categoria.nome}</span>
      <span>Estado: {toolStates[tool.estado] ?? tool.estado}</span>
      <span className={`availability ${tool.disponivel ? 'available' : 'unavailable'}`}>
        {tool.disponivel ? 'Disponível' : 'Indisponível'}
      </span>
    </div>
  )
}
