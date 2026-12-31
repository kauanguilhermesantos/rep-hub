import { formatarMoeda, formatarPercentual } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface ResumoPedidoModalProps {
  // Textos como estão nos campos do formulário
  quantidade: string
  valorTotal: string
  comissaoPercentual: string
  comPreposto: boolean
  percentualPreposto: string
  oculto?: boolean
}

const numero = (texto: string) => parseFloat(texto) || 0

// Só exibição, arredondado por pedido como o servidor (2 casas); o valor oficial vem da API ao salvar
export default function ResumoPedidoModal({ quantidade, valorTotal, comissaoPercentual, comPreposto, percentualPreposto, oculto = false }: ResumoPedidoModalProps) {
  const moeda = (n: number) => (oculto ? VALOR_OCULTO : formatarMoeda(n))
  const valor = numero(valorTotal)
  const pctComissao = numero(comissaoPercentual)
  const pctPreposto = comPreposto ? numero(percentualPreposto) : 0
  const pctVoce = Math.round((pctComissao - pctPreposto) * 100) / 100

  const comissao = Math.round(valor * pctComissao) / 100
  const doPreposto = Math.round(valor * pctPreposto) / 100
  const suaParte = Math.round((comissao - doPreposto) * 100) / 100

  const linhas = [
    ['Pares', numero(quantidade).toLocaleString('pt-BR')],
    ['Valor total', moeda(valor)],
    [`Comissão · ${formatarPercentual(pctComissao)}`, moeda(comissao)],
    ...(comPreposto ? [[`Preposto · ${formatarPercentual(pctPreposto)}`, `− ${moeda(doPreposto)}`]] : []),
  ]

  return (
    <aside aria-label="Resumo do pedido" className="flex w-full flex-col gap-1 bg-titulo p-6 text-white">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-medio">
        <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
        Resumo
      </p>
      <p className="mt-0.5 mb-3 text-xs text-azul-claro">Atualiza enquanto você preenche.</p>
      {linhas.map(([rotulo, texto]) => (
        <div key={rotulo} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-azul-claro/20 py-2.5">
          <span className="text-[13px] text-azul-claro">{rotulo}</span>
          <span className="ml-auto text-[15px] font-semibold whitespace-nowrap">{texto}</span>
        </div>
      ))}
      <div className="mt-3 flex flex-col gap-2.5 bg-white p-4 text-titulo">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-acao">
          <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
          Sua parte
        </p>
        <p className={`leading-[34px] font-extrabold tracking-[-0.03em] wrap-anywhere ${moeda(suaParte).length > 11 ? 'text-xl' : 'text-[30px]'}`}>
          {moeda(suaParte)}
        </p>
        <div aria-hidden="true" className="flex h-2 gap-0.5">
          <span className="bg-acao" style={{ flexGrow: Math.max(pctVoce, 0) || (comPreposto ? 0 : 1) }} />
          {pctPreposto > 0 && <span className="bg-azul-claro" style={{ flexGrow: pctPreposto }} />}
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-xs text-gray-600">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
            {comPreposto ? `Você ${formatarPercentual(pctVoce)}` : 'Comissão inteira · sem preposto'}
          </span>
          {comPreposto && (
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 shrink-0 bg-azul-claro" />
              Preposto {formatarPercentual(pctPreposto)}
            </span>
          )}
        </div>
      </div>
    </aside>
  )
}
