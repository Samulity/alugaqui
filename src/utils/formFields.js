export function readText(fields, name) {
  const value = fields.get(name).trim()
  if (!value) throw new Error('Preencha os campos obrigatórios.')
  return value
}
