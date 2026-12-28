export function primeiroEUltimoNome(nomeCompleto?: string): string {
  if (!nomeCompleto) return ""
  const partes = nomeCompleto.trim().split(/\s+/)
  if (partes.length === 1) return partes[0]
  return `${partes[0]} ${partes[partes.length - 1]}`
}
 
export function iniciais(nomeCompleto?: string): string {
  if (!nomeCompleto) return ""
  const partes = nomeCompleto.trim().split(/\s+/)
  const primeira = partes[0]?.[0] ?? ""
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ""
  return (primeira + ultima).toUpperCase()
}

/** Sigla de uma marca: Passo Firme → PF, Trilha → TR, vazio → — */
export function sigla(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : partes[0].slice(0, 2)
  return letras.toUpperCase() || "—"
}
