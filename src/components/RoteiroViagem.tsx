'use client'

import { FormEvent, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Plus, X } from 'lucide-react'
import SeletorEstadoCidade from '@/components/SeletorEstadoCidade'
import TituloSecao from '@/components/TituloSecao'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { MAX_MUNICIPIOS, mover, pedidosDaParada, separarParada } from '@/lib/roteiro'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { notificar } from '@/services/notificacoesService'
import type { PedidoDaViagem } from '@/services/viagemPedidosService'
import { atualizarViagem, normalizarBusca, Viagem } from '@/services/viagensService'

interface RoteiroViagemProps {
  viagem: Viagem
  pedidos: PedidoDaViagem[]
  oculto: boolean
  onSalvo: (viagem: Viagem) => void
}

const BOTAO = 'inline-flex size-10 shrink-0 items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-30 md:size-11'

export default function RoteiroViagem({ viagem, pedidos, oculto, onSalvo }: RoteiroViagemProps) {
  // A mudança aparece na hora; se o salvamento falhar, volta a valer o que está na viagem
  const [pendente, setPendente] = useState<string[] | null>(null)
  const [aberto, setAberto] = useState(false)
  const [estado, setEstado] = useState('')
  const [cidade, setCidade] = useState('')
  const [erros, setErros] = useState<{ estado?: string; cidade?: string }>({})
  const enviando = useRef(false)

  const roteiro = pendente ?? viagem.roteiro ?? []
  const salvando = pendente !== null
  const longo = roteiro.length > 5
  const recolhido = longo && !aberto

  async function salvar(novo: string[], aviso?: string): Promise<boolean> {
    if (enviando.current) return false
    enviando.current = true
    setPendente(novo)
    try {
      onSalvo(await atualizarViagem(viagem.id, {
        titulo: viagem.titulo, dataInicio: viagem.dataInicio, observacoes: viagem.observacoes, roteiro: novo,
      }))
      if (aviso) notificar.sucesso(aviso)
      return true
    } catch (err) {
      notificar.erro(err instanceof Error ? err.message : 'Não foi possível salvar o roteiro')
      return false
    } finally {
      enviando.current = false
      setPendente(null)
    }
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    if (!estado || !cidade) return setErros(estado ? { cidade: 'Selecione a cidade' } : { estado: 'Selecione o estado' })
    const parada = `${cidade} - ${estado}`
    if (roteiro.some((p) => normalizarBusca(p) === normalizarBusca(parada))) return setErros({ cidade: 'Esse município já está no roteiro' })
    if (roteiro.length >= MAX_MUNICIPIOS) return setErros({ cidade: `O roteiro pode ter no máximo ${MAX_MUNICIPIOS} municípios` })
    setErros({})
    if (await salvar([...roteiro, parada], 'Parada adicionada ao roteiro.')) setCidade('') // o estado fica para a próxima
  }

  function removerParada(i: number) {
    const cidadeDa = (parada: string) => normalizarBusca(separarParada(parada).cidade)
    const repetida = roteiro.some((p, j) => j !== i && cidadeDa(p) === cidadeDa(roteiro[i]))
    // O servidor inclui as cidades dos pedidos no roteiro: a parada voltaria sozinha
    if (!repetida && pedidosDaParada(roteiro[i], pedidos).quantidade > 0) {
      return notificar.info(`${roteiro[i]} está no roteiro porque tem pedidos desta viagem.`)
    }
    salvar(roteiro.filter((_, j) => j !== i), 'Parada removida do roteiro.')
  }

  function mudarOrdem(de: number, para: number) {
    setAberto(true) // recolhido, a parada movida poderia sumir da tela
    salvar(mover(roteiro, de, para))
  }

  function parada(nome: string, i: number) {
    const { cidade: local, uf } = separarParada(nome)
    const { quantidade, valor } = pedidosDaParada(nome, pedidos)
    // Viagens antigas podem ter a mesma parada duas vezes
    const repeticao = roteiro.slice(0, i).filter((p) => p === nome).length
    return (
      <li key={`${nome}-${repeticao}`} className="flex gap-3 md:gap-4">
        <span aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center">
          <span className="mt-2 flex size-8 shrink-0 items-center justify-center rounded-full bg-marca text-[13px] font-bold text-white">{i + 1}</span>
          <span className="min-h-4 w-0.5 flex-1 bg-azul-claro" />
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1 pt-1 pb-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-bold text-titulo wrap-anywhere">
              {local}{uf && <span className="ml-2 text-[11px] tracking-widest text-gray-500">{uf}</span>}
            </p>
            <p className="text-[13px] text-gray-500 tabular-nums">
              {quantidade === 0 ? 'Nenhum pedido' : `${quantidade} ${quantidade === 1 ? 'pedido' : 'pedidos'} · ${oculto ? VALOR_OCULTO : formatarMoeda(valor)}`}
            </p>
          </div>
          <button type="button" disabled={salvando || i === 0} onClick={() => mudarOrdem(i, i - 1)} aria-label={`Mover ${nome} para cima`} title="Mover para cima"
            className={`${BOTAO} text-gray-500 hover:bg-cinza-hover hover:text-marca`}><ArrowUp size={18} aria-hidden="true" /></button>
          <button type="button" disabled={salvando || i === roteiro.length - 1} onClick={() => mudarOrdem(i, i + 1)} aria-label={`Mover ${nome} para baixo`} title="Mover para baixo"
            className={`${BOTAO} text-gray-500 hover:bg-cinza-hover hover:text-marca`}><ArrowDown size={18} aria-hidden="true" /></button>
          <button type="button" disabled={salvando} onClick={() => removerParada(i)} aria-label={`Remover ${nome} do roteiro`} title="Remover do roteiro"
            className={`${BOTAO} text-perigo hover:bg-red-50`}><X size={18} aria-hidden="true" /></button>
        </div>
      </li>
    )
  }

  const itens = roteiro.map(parada)
  const Seta = recolhido ? ChevronDown : ChevronUp
  const alternador = longo && (
    <li key="alternar" className="flex gap-3 md:gap-4">
      <span aria-hidden="true" className="flex w-8 shrink-0 justify-center"><span className="border-l-2 border-dashed border-azul-claro" /></span>
      <button type="button" aria-expanded={!recolhido} onClick={() => setAberto(recolhido)}
        className="mb-4 inline-flex min-h-11 items-center gap-2 border border-dashed border-azul-medio bg-fundo px-4 text-sm font-semibold text-marca transition-colors hover:bg-selo">
        <Seta size={16} aria-hidden="true" />
        {recolhido ? `Mostrar mais ${roteiro.length - 4} paradas` : 'Mostrar menos'}
      </button>
    </li>
  )

  return (
    <section aria-labelledby="t-geral" className="border border-gray-200 bg-white">
      <div className="px-4 pt-5 pb-4 md:px-8 md:pt-7 md:pb-6"><TituloSecao rotulo="Roteiro" titulo="Informações gerais" id="t-geral" /></div>
      <div className="flex flex-wrap border-t border-gray-100">
        <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-4 px-4 pt-5 pb-6 md:px-8 md:pb-7 max-md:basis-full">
          <p id="t-municipios" className="text-[13px] text-gray-500">
            Municípios visitados{roteiro.length > 0 && ` · ${roteiro.length} ${roteiro.length === 1 ? 'parada' : 'paradas, em ordem'}`}
          </p>
          {roteiro.length === 0 && <p className="text-[15px] text-gray-600">Nenhuma parada ainda. As cidades dos pedidos associados entram aqui sozinhas, e você pode adicionar outras.</p>}
          <ol aria-labelledby="t-municipios" aria-busy={salvando} className="flex flex-col empty:hidden">
            {recolhido ? [...itens.slice(0, 3), alternador, itens.at(-1)] : [...itens, alternador]}
          </ol>
          <form onSubmit={adicionar} noValidate className="flex gap-3 md:gap-4">
            <span aria-hidden="true" className="mt-9 flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-azul-medio text-acao"><Plus size={16} /></span>
            <div className="flex min-w-0 flex-1 flex-wrap items-start gap-3 *:max-md:basis-full">
              <div className="grid min-w-0 flex-[2_1_360px] gap-3 md:grid-cols-2">
                <SeletorEstadoCidade obrigatorio estado={estado} cidade={cidade} erroEstado={erros.estado} erroCidade={erros.cidade}
                  onChange={(uf, nome) => { setEstado(uf); setCidade(nome); setErros({}) }} />
              </div>
              <button type="submit" disabled={salvando}
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-acao px-[18px] text-[15px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-acao-hover disabled:cursor-not-allowed disabled:opacity-60 md:mt-7">
                <Plus size={18} aria-hidden="true" />
                Adicionar parada
              </button>
            </div>
          </form>
        </div>
        {viagem.observacoes && (
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2 border-gray-100 px-4 py-5 max-xl:basis-full max-xl:border-t md:px-8 xl:border-l">
            <h3 className="text-[13px] text-gray-500">Observações</h3>
            <p className="text-[15px] leading-6 whitespace-pre-line text-gray-800 wrap-anywhere">{viagem.observacoes}</p>
          </div>
        )}
      </div>
    </section>
  )
}
