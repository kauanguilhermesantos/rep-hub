'use client'

import { useState } from 'react'
import BotaoBaixarPdf from '@/components/BotaoBaixarPdf'
import ComparacaoPeriodo from '@/components/ComparacaoPeriodo'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoFaixa, EsqueletoLista } from '@/components/Esqueleto'
import EvolucaoComissao from '@/components/EvolucaoComissao'
import FaixaIndicadores from '@/components/FaixaIndicadores'
import RankingMedidas from '@/components/RankingMedidas'
import SeletorPeriodo from '@/components/SeletorPeriodo'
import TabelaRelatorioMarcas, { MarcaEscolhida } from '@/components/TabelaRelatorioMarcas'
import type { MedidaMarca } from '@/lib/medidasRelatorio'
import { OPCOES_RELATORIO, textoDoPeriodo } from '@/lib/periodo'
import { usePeriodo } from '@/lib/usePeriodo'
import { useRelatorioComparado } from '@/lib/useRelatorioComparado'

const MEDIDAS: { id: MedidaMarca; rotulo: string; pergunta: string }[] = [
  { id: 'comissao', rotulo: 'Comissão', pergunta: 'Qual marca mais rendeu' },
  { id: 'comissaoMedia', rotulo: 'Comissão média', pergunta: 'Qual marca paga melhor' },
  { id: 'valorPorPedido', rotulo: 'Valor por pedido', pergunta: 'Qual marca faz pedidos maiores' },
]
const VAZIO = 'Nenhum pedido neste período.'

export default function RelatorioMarcas({ oculto }: { oculto: boolean }) {
  const [periodo, setPeriodo] = usePeriodo('relatorio-marcas', OPCOES_RELATORIO)
  const [marca, setMarca] = useState<MarcaEscolhida>(null)
  const relatorio = useRelatorioComparado(periodo)
  const { atual, anterior, rotuloAnterior } = relatorio

  const comum = { rotuloAnterior, oculto }
  const esmaecido = relatorio.carregando ? 'opacity-60' : ''

  return (
    <div className="relative flex flex-col gap-6 md:gap-8">
      <div className="flex flex-wrap items-start gap-3">
        <SeletorPeriodo opcoes={OPCOES_RELATORIO} valor={periodo} onChange={setPeriodo} />
        {/* Do tablet para cima, na linha das abas: ao lado das datas, quebrava sozinho para outra linha */}
        <BotaoBaixarPdf
          caminho="/api/relatorios/marcas/pdf"
          params={{ periodo: periodo.id, inicio: periodo.inicio, fim: periodo.fim, marcaId: marca?.id }}
          className="max-md:w-full md:absolute md:right-0 md:bottom-full md:mb-[37px]"
        />
      </div>

      {relatorio.erro ? (
        <ErroCarregamento mensagem={relatorio.erro} recarregar={relatorio.recarregar} />
      ) : !atual ? (
        <Carregando rotulo="Carregando resumo do período"><EsqueletoFaixa itens={3} /></Carregando>
      ) : (
        <div aria-busy={relatorio.carregando} className={esmaecido}>
          <FaixaIndicadores
            rotulo="Resumo do período"
            oculto={oculto}
            destaque={{
              rotulo: 'Comissão total', valor: atual.valorTotalComissao, formato: 'moeda',
              nota: <ComparacaoPeriodo atual={atual.valorTotalComissao} anterior={anterior?.valorTotalComissao} destaque {...comum} />,
            }}
            itens={[
              { rotulo: 'Valor em vendas', valor: atual.valorTotalVendas, formato: 'moeda', nota: <ComparacaoPeriodo atual={atual.valorTotalVendas} anterior={anterior?.valorTotalVendas} {...comum} /> },
              { rotulo: 'Pares', valor: atual.totalPares, formato: 'inteiro', nota: <ComparacaoPeriodo atual={atual.totalPares} anterior={anterior?.totalPares} {...comum} /> },
              { rotulo: 'Pedidos', valor: atual.totalPedidos, formato: 'inteiro', nota: <ComparacaoPeriodo atual={atual.totalPedidos} anterior={anterior?.totalPedidos} emQuantidade {...comum} /> },
            ]}
          />
        </div>
      )}

      <div className="flex flex-wrap items-stretch gap-6">
        <EvolucaoComissao periodo={periodo} campo="valorTotalComissao" vazio={VAZIO} oculto={oculto} />
        {!relatorio.erro && (
          <RankingMedidas por="marca" medidas={MEDIDAS} notaComissao="A porcentagem é a parte da marca na comissão total." periodo={textoDoPeriodo(periodo)}
            linhas={atual && atual.vendasPorMarca} carregando={relatorio.carregando} vazio={VAZIO} oculto={oculto} />
        )}
      </div>

      {!relatorio.erro && (atual ? (
        <div aria-busy={relatorio.carregando} className={esmaecido}>
          <TabelaRelatorioMarcas marcas={atual.vendasPorMarca} marca={marca} onMarca={setMarca} oculto={oculto} />
        </div>
      ) : (
        <Carregando rotulo="Carregando detalhamento por marca"><EsqueletoLista visualizacao="lista" linhas={5} /></Carregando>
      ))}
    </div>
  )
}
