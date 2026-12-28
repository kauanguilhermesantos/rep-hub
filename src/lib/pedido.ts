import type { Pedido } from '@/app/(app)/pedidos/page'

// O que sobra da comissão depois da parte do preposto
export const suaParte = (p: Pedido) => Math.round((p.valorComissao - (p.valorComissaoPreposto ?? 0)) * 100) / 100

export const localDe = (p: Pedido) => [p.cidade, p.estado].filter(Boolean).join('/')

// Com prepostoId e sem nome, o preposto foi apagado
export const nomeDoPreposto = (p: Pedido) => p.prepostoId ? p.prepostoNome || 'Preposto removido' : null

export const contarPares = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'par' : 'pares'}`
