import ModalConfirmacao from '@/components/ModalConfirmacao'
import { formatarData, formatarDataIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { sigla } from '@/lib/formatoNome'
import { impactoNaViagem } from '@/lib/impactoViagem'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { Despesa } from '@/services/despesasService'
import type { PedidoDaViagem } from '@/services/viagemPedidosService'
import type { Viagem } from '@/services/viagensService'

interface RemocaoProps {
  viagem: Viagem
  oculto: boolean
  onClose: () => void
  /** Deve lançar erro em caso de falha: a mensagem aparece na janela */
  onConfirmar: () => Promise<void>
}

function Item({ selo, titulo, detalhes, valor, extra }: { selo?: string; titulo: string; detalhes: string; valor: string; extra?: string }) {
  return (
    <div className="flex items-center gap-3.5 border border-gray-200 bg-[#f8fafc] px-4 py-3.5">
      {selo && <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center bg-selo text-sm font-extrabold text-marca max-md:hidden">{selo}</span>}
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-800">{titulo}</p>
        <p className="text-[13px] leading-[18px] text-gray-500">{detalhes}</p>
      </div>
      <div className="shrink-0 text-right whitespace-nowrap tabular-nums">
        <p className="font-extrabold text-titulo">{valor}</p>
        {extra && <p className="text-xs text-marca">{extra}</p>}
      </div>
    </div>
  )
}

function AntesEDepois({ linhas, piora, oculto }: { linhas: { rotulo: string; antes: number; depois: number }[]; piora: boolean; oculto: boolean }) {
  const [caixa, rotuloCor, valorCor] = piora
    ? ['divide-red-200 border-red-200 bg-red-50', 'text-[#7f1d1d]', 'text-[#991b1b]']
    : ['divide-[#c7d7fe] border-[#c7d7fe] bg-[#f5f8ff]', 'text-gray-600', 'text-marca']
  return (
    <dl className={`flex border max-md:flex-col max-md:divide-y md:divide-x ${caixa}`}>
      {linhas.map(({ rotulo, antes, depois }) => (
        <div key={rotulo} className="min-w-0 flex-1 px-4 py-3">
          <dt className={`text-xs ${rotuloCor}`}>{rotulo}</dt>
          <dd className={`mt-0.5 font-bold tabular-nums ${valorCor}`}>
            {oculto ? VALOR_OCULTO : <>{formatarMoeda(antes)} <span aria-hidden="true">→</span><span className="sr-only">passa para</span> <span className="whitespace-nowrap">{formatarMoeda(depois)}</span></>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function ExcluirDespesaModal({ despesa, viagem, oculto, onClose, onConfirmar }: RemocaoProps & { despesa: Despesa }) {
  const depois = impactoNaViagem(viagem, { despesas: -despesa.valor })
  return (
    <ModalConfirmacao isOpen onClose={onClose} title="Excluir esta despesa?" confirmar="Excluir despesa" onConfirmar={onConfirmar}>
      <div className="flex flex-col gap-4">
        <Item titulo={despesa.descricao} detalhes={`${despesa.categoriaNome} · ${formatarDataIso(despesa.data)}`} valor={oculto ? VALOR_OCULTO : formatarMoeda(despesa.valor)} />
        <AntesEDepois piora={false} oculto={oculto} linhas={[
          { rotulo: 'Despesas da viagem', antes: viagem.totalDespesas, depois: depois.despesas },
          { rotulo: 'Lucro da viagem', antes: viagem.lucro, depois: depois.lucro },
        ]} />
        <p>Essa ação não pode ser desfeita.</p>
      </div>
    </ModalConfirmacao>
  )
}

export function RemoverPedidoModal({ pedido, viagem, oculto, onClose, onConfirmar }: RemocaoProps & { pedido: PedidoDaViagem }) {
  const moeda = (valor: number) => (oculto ? VALOR_OCULTO : formatarMoeda(valor))
  const depois = impactoNaViagem(viagem, { comissao: -pedido.valorComissao })
  const local = pedido.cidade ? [pedido.cidade, pedido.estado].filter(Boolean).join(' - ') : '—'
  return (
    <ModalConfirmacao isOpen onClose={onClose} title="Remover este pedido da viagem?" confirmar="Remover da viagem" onConfirmar={onConfirmar}>
      <div className="flex flex-col gap-4">
        <p>
          O pedido <strong className="text-gray-800">não é excluído</strong>. Ele só deixa de fazer parte desta viagem e volta a ficar disponível para outra.
        </p>
        <Item selo={sigla(pedido.cliente)} titulo={pedido.cliente} detalhes={`${pedido.marcaNome ?? 'Marca removida'} · ${local} · ${formatarData(pedido.dataCadastro)}`}
          valor={moeda(pedido.valorTotal)} extra={`Comissão ${moeda(pedido.valorComissao)}`} />
        <AntesEDepois piora oculto={oculto} linhas={[
          { rotulo: 'Comissão da viagem', antes: viagem.totalComissao, depois: depois.comissao },
          { rotulo: 'Lucro da viagem', antes: viagem.lucro, depois: depois.lucro },
        ]} />
      </div>
    </ModalConfirmacao>
  )
}
