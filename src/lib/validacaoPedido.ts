import { hojeIso } from '@/lib/formatoHora'

interface CamposPedido {
  data: string
  cliente: string
  estado: string
  cidade: string
  marcaId: string
  quantidade: string
  valorTotal: string
  comissaoPercentual: string
  prepostoId: string
  percentualPreposto: string
}

// Número com até 2 casas decimais (o <input type="number"> entrega "" quando o texto é inválido)
const DUAS_CASAS = /^-?\d+(\.\d{1,2})?$/

function validarPercentual(valor: string, nome: string): string | undefined {
  if (!valor.trim()) return `Informe ${nome}`
  if (!DUAS_CASAS.test(valor)) return `${nome[0].toUpperCase()}${nome.slice(1)} deve ter no máximo duas casas decimais`
  const numero = Number(valor)
  if (numero < 0) return `${nome[0].toUpperCase()}${nome.slice(1)} não pode ser negativa`
  if (numero > 100) return `${nome[0].toUpperCase()}${nome.slice(1)} não pode passar de 100%`
}

// Mesmas regras e mensagens do PedidoRequest do backend; as chaves são as que o backend usa nos erros de campo
export function validarPedido(c: CamposPedido, { exigirLocal }: { exigirLocal: boolean }): Record<string, string> {
  const erros: Record<string, string> = {}

  if (!c.data) erros.data = 'A data do pedido é obrigatória'
  else if (c.data > hojeIso()) erros.data = 'A data do pedido não pode ser futura'

  if (!c.cliente.trim()) erros.cliente = 'O cliente é obrigatório'

  if (exigirLocal && !c.estado) erros.estado = 'O estado é obrigatório'
  if (exigirLocal && !c.cidade) erros.cidade = 'A cidade é obrigatória'

  if (!c.marcaId) erros['marca.id'] = 'Selecione uma marca'

  if (c.prepostoId && c.percentualPreposto.trim()) {
    const erro = validarPercentual(c.percentualPreposto, 'a comissão do preposto')
    if (erro) erros.comissaoPrepostoPercentual = erro
  }

  if (!c.quantidade.trim()) erros.quantPares = 'A quantidade de pares é obrigatória'
  else if (!/^\d+$/.test(c.quantidade) || Number(c.quantidade) < 1) erros.quantPares = 'A quantidade de pares deve ser maior que zero'

  if (!c.valorTotal.trim()) erros.valorTotal = 'O valor total é obrigatório'
  else if (!DUAS_CASAS.test(c.valorTotal)) erros.valorTotal = 'Informe um valor válido, com no máximo 2 casas decimais'
  else if (Number(c.valorTotal) <= 0) erros.valorTotal = 'O valor total deve ser maior que zero'

  const erroComissao = validarPercentual(c.comissaoPercentual, 'a comissão')
  if (erroComissao) erros.comissaoPercentual = erroComissao

  return erros
}
