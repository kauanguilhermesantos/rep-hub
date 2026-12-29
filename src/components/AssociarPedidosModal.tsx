'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2, Search } from 'lucide-react'
import { classeCampo } from '@/components/Campo'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Carregando, EsqueletoLista } from '@/components/Esqueleto'
import Modal from '@/components/Modal'
import PainelImpacto from '@/components/PainelImpacto'
import { associarPedidos, LIMITE_PEDIDOS_DISPONIVEIS, listarPedidosDisponiveis, PedidoDaViagem } from '@/services/viagemPedidosService'
import { formatarData } from '@/lib/formatoHora'
import { subtrair } from '@/lib/acerto'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { sigla } from '@/lib/formatoNome'
import { impactoNaViagem } from '@/lib/impactoViagem'
import { contarPares } from '@/lib/pedido'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import type { Viagem } from '@/services/viagensService'

interface AssociarPedidosModalProps {
  isOpen: boolean
  onClose: () => void
  viagem: Viagem
  ocultarValores?: boolean
  // Chamado depois que o backend confirmou a associação (a página recarrega os dados)
  onAssociados: (quantidade: number) => Promise<void> | void
  // Chamado quando o backend indica que a viagem mudou (ex.: finalizada em outra sessão)
  onViagemAlterada: () => void
}

const ATRASO_BUSCA_MS = 400
const MAX_POR_VEZ = 200 // o mesmo limite do AssociarPedidosRequest no backend

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 max-md:px-3'

function localidade(p: PedidoDaViagem): string {
  if (p.cidade && p.estado) return `${p.cidade} - ${p.estado}`
  return p.cidade || p.estado || '—'
}

export default function AssociarPedidosModal({
  isOpen, onClose, viagem, ocultarValores = false, onAssociados, onViagemAlterada,
}: AssociarPedidosModalProps) {
  const viagemId = viagem.id
  const [disponiveis, setDisponiveis] = useState<PedidoDaViagem[]>([])
  // Guarda o pedido inteiro: um marcado pode não estar na busca atual, mas entra nas somas
  const [selecionados, setSelecionados] = useState<Map<string, PedidoDaViagem>>(new Map())
  const [busca, setBusca] = useState('')
  // O que foi pedido ao servidor; mudar qualquer campo recarrega a lista
  const [consulta, setConsulta] = useState({ busca: '', recarga: 0 })
  const [carregando, setCarregando] = useState(false)
  const [erroCarga, setErroCarga] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const enviando = useRef(false)

  const carregar = () => setConsulta((c) => ({ ...c, recarga: c.recarga + 1 }))

  useEffect(() => {
    if (!isOpen) return
    setSelecionados(new Map())
    setBusca('')
    setConsulta({ busca: '', recarga: 0 })
    setErro('')
    setSalvando(false)
    enviando.current = false
  }, [isOpen, viagemId])

  // Sempre busca a lista atual do backend ao abrir (outro pedido pode ter sido vinculado/excluído)
  useEffect(() => {
    if (!isOpen) return
    let ativo = true // descarta a resposta de uma busca que já foi trocada por outra
    setCarregando(true)
    setErroCarga('')
    listarPedidosDisponiveis(viagemId, consulta.busca)
      .then((pedidos) => { if (ativo) setDisponiveis(pedidos) })
      .catch((err) => {
        if (!ativo) return
        setDisponiveis([])
        setErroCarga(err instanceof Error ? err.message : 'Não foi possível carregar os pedidos disponíveis')
      })
      .finally(() => { if (ativo) setCarregando(false) })
    return () => { ativo = false }
  }, [isOpen, viagemId, consulta])

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    const termo = busca.trim()
    if (termo === consulta.busca) return
    const timer = setTimeout(() => setConsulta((c) => ({ ...c, busca: termo })), ATRASO_BUSCA_MS)
    return () => clearTimeout(timer)
  }, [busca, consulta.busca])

  function marcar(pedidos: PedidoDaViagem[], marcado: boolean) {
    setSelecionados((atual) => {
      const novo = new Map(atual)
      for (const p of pedidos) {
        if (marcado) novo.set(p.id, p)
        else novo.delete(p.id)
      }
      return novo
    })
  }

  async function confirmar() {
    if (enviando.current || selecionados.size === 0 || selecionados.size > MAX_POR_VEZ) return
    enviando.current = true
    setSalvando(true)
    setErro('')
    const ids = Array.from(selecionados.keys())
    try {
      await associarPedidos(viagemId, ids)
      await onAssociados(ids.length)
      onClose()
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : 'Não foi possível associar os pedidos'
      setErro(mensagem)
      // 404 (pedido sumiu/não é seu) e 409 (já em outra viagem / viagem finalizada):
      // a situação mudou, então recarrega a lista e os dados da viagem para não oferecer opções inválidas
      setSelecionados(new Map())
      carregar()
      onViagemAlterada()
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  const valor = (v: number) => (ocultarValores ? VALOR_OCULTO : formatarMoeda(v))

  const marcados = [...selecionados.values()]
  const quantidade = marcados.length
  const somar = (campo: 'valorTotal' | 'valorComissao') => marcados.reduce((soma, p) => subtrair(soma, -p[campo]), 0)
  const [valorMarcado, comissaoMarcada] = [somar('valorTotal'), somar('valorComissao')]
  const listadosMarcados = disponiveis.filter((p) => selecionados.has(p.id)).length
  const todos = disponiveis.length > 0 && listadosMarcados === disponiveis.length

  return (
    <Modal isOpen={isOpen} onClose={salvando ? () => {} : onClose} title="Adicionar pedidos à viagem" rotulo={viagem.titulo} larguraMaxima="max-w-[960px]">
      <div className="flex flex-col gap-[18px]">
        <p className="text-sm text-gray-500">
          Escolha pedidos já cadastrados. Eles não são copiados nem alterados, e cada pedido só pode estar em uma viagem.
        </p>

        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-3.5">
            <div className="relative">
              <label htmlFor="busca-pedidos" className="sr-only">Buscar pedidos</label>
              <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                id="busca-pedidos"
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por cliente, marca ou cidade"
                className={`${classeCampo()} bg-[#f8fafc]! pl-[42px]!`}
              />
            </div>

            {carregando ? (
              <Carregando rotulo="Carregando pedidos…"><EsqueletoLista visualizacao="lista" linhas={5} /></Carregando>
            ) : erroCarga ? (
              <ErroCarregamento mensagem={erroCarga} recarregar={carregar} />
            ) : disponiveis.length === 0 ? (
              <p className="border border-gray-200 bg-[#f8fafc] px-4 py-8 text-center text-sm text-gray-500">
                {consulta.busca
                  ? 'Nenhum pedido encontrado para essa busca.'
                  : 'Nenhum pedido disponível. Todos os seus pedidos já estão associados a alguma viagem, ou ainda não há pedidos cadastrados.'}
              </p>
            ) : (
              <div className="border border-gray-200">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-gray-200 bg-[#f8fafc] px-4 text-xs font-bold uppercase tracking-widest text-gray-500">
                  <input
                    type="checkbox"
                    checked={todos}
                    ref={(el) => { if (el) el.indeterminate = listadosMarcados > 0 && !todos }}
                    onChange={() => marcar(disponiveis, !todos)}
                    disabled={salvando}
                    className="size-[18px] shrink-0 accent-acao"
                  />
                  Selecionar todos · {disponiveis.length} {disponiveis.length === 1 ? 'disponível' : 'disponíveis'}
                </label>
                <ul className="max-h-[45vh] divide-y divide-gray-100 overflow-y-auto">
                  {disponiveis.map((p) => {
                    const marcado = selecionados.has(p.id)
                    return (
                      <li key={p.id}>
                        <label className={`flex min-w-0 cursor-pointer items-center gap-3 px-4 py-3 transition-colors ${marcado ? 'bg-[#eef4ff] hover:bg-[#dfe9ff]' : 'hover:bg-[#f8fafc]'}`}>
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => marcar([p], !marcado)}
                            disabled={salvando}
                            className="size-[18px] shrink-0 accent-acao"
                          />
                          <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center text-sm font-extrabold max-md:hidden ${marcado ? 'bg-acao text-white' : 'bg-selo text-marca'}`}>{sigla(p.cliente)}</span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-[15px] font-semibold text-gray-800 wrap-anywhere">{p.cliente}</span>
                            <span className="text-[13px] leading-[18px] text-gray-500 wrap-anywhere">
                              {p.marcaNome ?? 'Marca removida'} · {localidade(p)} · {formatarData(p.dataCadastro)}
                              {p.quantPares !== null && ` · ${contarPares(p.quantPares)}`}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col gap-0.5 text-right whitespace-nowrap tabular-nums">
                            <span className="text-[15px] font-extrabold tracking-[-0.01em] text-titulo">{valor(p.valorTotal)}</span>
                            <span className="text-xs text-marca">Comissão {valor(p.valorComissao)}</span>
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {!carregando && disponiveis.length >= LIMITE_PEDIDOS_DISPONIVEIS && (
              <p className="text-xs text-gray-500">
                Mostrando os {LIMITE_PEDIDOS_DISPONIVEIS} pedidos mais recentes. Use a busca para encontrar os outros.
              </p>
            )}
          </div>

          <PainelImpacto
            titulo="Como a viagem fica"
            nota="Atualiza conforme você marca os pedidos."
            linhas={[
              { rotulo: 'Pedidos', valor: quantidade ? `${viagem.quantidadePedidos} → ${viagem.quantidadePedidos + quantidade}` : `${viagem.quantidadePedidos}` },
              { rotulo: 'Valor dos pedidos', valor: valor(subtrair(viagem.totalVendas, -valorMarcado)) },
              { rotulo: 'Comissão', valor: `+ ${valor(comissaoMarcada)}` },
            ]}
            lucroAntes={viagem.lucro}
            depois={impactoNaViagem(viagem, { comissao: comissaoMarcada })}
            oculto={ocultarValores}
          />
        </div>

        {(erro || quantidade > MAX_POR_VEZ) && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{erro || `Selecione no máximo ${MAX_POR_VEZ} pedidos por vez.`}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <p aria-live="polite" className="text-sm text-gray-500 max-md:w-full md:mr-auto">
            <strong className="text-titulo">{quantidade} {quantidade === 1 ? 'selecionado' : 'selecionados'}</strong>
            {quantidade > 0 && ` · ${valor(valorMarcado)}`}
          </p>
          <button type="button" onClick={onClose} disabled={salvando} className={`${BOTAO} border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 max-md:flex-1`}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={salvando || quantidade === 0 || quantidade > MAX_POR_VEZ}
            className={`${BOTAO} bg-acao text-white hover:bg-acao-hover max-md:flex-[1.6]`}
          >
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {quantidade === 0 ? 'Associar pedidos' : `Associar ${quantidade} ${quantidade === 1 ? 'pedido' : 'pedidos'}`}
          </button>
        </div>
      </div>
    </Modal>
  )
}
