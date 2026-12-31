'use client'

import { ReactNode, useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import Campo, { doCampo } from '@/components/Campo'
import { Marca } from '@/components/MarcaCard'
import ResumoPedidoModal from '@/components/ResumoPedidoModal'
import SeletorEstadoCidade from '@/components/SeletorEstadoCidade'
import SeletorPreposto from '@/components/SeletorPreposto'
import { ApiError } from '@/lib/ApiError'
import { hojeIso } from '@/lib/formatoHora'
import { useOcultarValores } from '@/lib/useOcultarValores'
import { validarPedido } from '@/lib/validacaoPedido'
import { PedidoFormPayload } from '@/services/pedidoService'

export interface ValoresPedido {
  data: string
  cliente: string
  estado: string
  cidade: string
  marcaId: string
  condicaoPagamento: string
  quantidade: string
  valorTotal: string
  comissaoPercentual: string
  prepostoId: string
  percentualPreposto: string
}

interface CamposPedidoProps {
  inicial: ValoresPedido
  marcas: Marca[]
  /** Pedidos antigos podem não ter estado e cidade: na edição eles são opcionais */
  exigirLocal: boolean
  /** Preposto já gravado no pedido: aparece mesmo se estiver inativo */
  vinculado?: { id: string; nome?: string }
  /** Mostrado acima dos botões, conforme o que está preenchido */
  aviso?: (valores: ValoresPedido) => ReactNode
  textoSalvar: string
  salvando: boolean
  setSalvando: (salvando: boolean) => void
  /** Deve lançar erro em caso de falha: a mensagem aparece aqui dentro */
  onSalvar: (payload: PedidoFormPayload) => Promise<void>
  onFechar: () => void
}

const Grupo = ({ children }: { children: string }) => (
  <h3 className="mt-2 border-t border-gray-200 pt-4 text-xs font-bold uppercase tracking-widest text-acao">{children}</h3>
)
const LINHA = 'grid gap-3.5 md:grid-cols-2 md:gap-3'
const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

// Formulário usado por Novo e Editar pedido, com o resumo da comissão ao lado
export default function CamposPedido({
  inicial, marcas, exigirLocal, vinculado, aviso, textoSalvar, salvando, setSalvando, onSalvar, onFechar,
}: CamposPedidoProps) {
  const { oculto } = useOcultarValores()
  const [v, setV] = useState(inicial)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState('')
  const formulario = useRef<HTMLFormElement>(null)
  const enviando = useRef(false) // o estado só bloqueia o botão na próxima renderização

  const mudar = (campo: keyof ValoresPedido) => (e: { target: { value: string } }) => setV((atual) => ({ ...atual, [campo]: e.target.value }))

  // No celular o campo com erro pode estar fora da tela
  useEffect(() => {
    if (Object.keys(erros).length > 0) formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [erros])

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (enviando.current) return
    setErroGeral('')
    const novos = validarPedido(v, { exigirLocal })
    // Texto que não é número chega como "": sem isto, passaria por campo opcional vazio
    if (formulario.current?.querySelector<HTMLInputElement>('#pedido-preposto-percentual')?.validity.badInput) {
      novos.comissaoPrepostoPercentual = 'Informe um percentual válido'
    }
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    enviando.current = true
    setSalvando(true)
    const valorTotal = parseFloat(v.valorTotal)
    const comissaoPercentual = parseFloat(v.comissaoPercentual)
    try {
      await onSalvar({
        data: v.data,
        cliente: v.cliente,
        estado: v.estado || undefined,
        cidade: v.cidade || undefined,
        marcaId: v.marcaId,
        condicaoPagamento: v.condicaoPagamento,
        quantPares: parseInt(v.quantidade),
        valorTotal,
        comissaoPercentual,
        valorComissao: (valorTotal * comissaoPercentual) / 100,
        prepostoId: v.prepostoId,
        comissaoPrepostoPercentual: v.percentualPreposto ? parseFloat(v.percentualPreposto) : undefined,
      })
      onFechar()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      setErroGeral(err instanceof Error ? err.message : 'Não foi possível salvar o pedido')
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>

          <Grupo>Cliente</Grupo>
          <div className={LINHA}>
            <Campo id="pedido-data" rotulo="Data do pedido" obrigatorio erro={erros.data}>
              <input {...doCampo('pedido-data', erros.data)} type="date" value={v.data} onChange={mudar('data')} required max={hojeIso()} />
            </Campo>
            <Campo id="pedido-cliente" rotulo="Cliente" obrigatorio erro={erros.cliente}>
              <input {...doCampo('pedido-cliente', erros.cliente)} type="text" value={v.cliente} onChange={mudar('cliente')} required placeholder="Nome do cliente" />
            </Campo>
          </div>
          <div className={LINHA}>
            <SeletorEstadoCidade
              estado={v.estado}
              cidade={v.cidade}
              onChange={(estado, cidade) => setV((atual) => ({ ...atual, estado, cidade }))}
              obrigatorio={exigirLocal}
              erroEstado={erros.estado}
              erroCidade={erros.cidade}
            />
          </div>

          <Grupo>Pedido</Grupo>
          <div className={LINHA}>
            <Campo id="pedido-marca" rotulo="Marca" obrigatorio erro={erros['marca.id']}>
              <select {...doCampo('pedido-marca', erros['marca.id'])} value={v.marcaId} onChange={mudar('marcaId')} required>
                <option value="">Selecione uma marca</option>
                {marcas.map((marca) => <option key={marca.id} value={marca.id}>{marca.nome}</option>)}
              </select>
              {marcas.length === 0 && <p className="text-[13px] text-amber-700">Cadastre uma marca antes de criar um pedido.</p>}
            </Campo>
            <Campo id="pedido-condicao" rotulo="Condição de pagamento" obrigatorio={false} erro={erros.condicaoPagamento}>
              <input {...doCampo('pedido-condicao', erros.condicaoPagamento)} type="text" value={v.condicaoPagamento} onChange={mudar('condicaoPagamento')} placeholder="Ex: 30/60 dias" />
            </Campo>
          </div>
          <div className="grid gap-3.5 md:grid-cols-3 md:gap-3">
            <Campo id="pedido-pares" rotulo="Pares" obrigatorio erro={erros.quantPares}>
              <input {...doCampo('pedido-pares', erros.quantPares)} type="number" value={v.quantidade} onChange={mudar('quantidade')} required min="1" placeholder="Ex: 20" />
            </Campo>
            <Campo id="pedido-valor" rotulo="Valor total" obrigatorio erro={erros.valorTotal}>
              <input {...doCampo('pedido-valor', erros.valorTotal)} type="number" value={v.valorTotal} onChange={mudar('valorTotal')} required min="0" step="0.01" placeholder="R$ 0,00" />
            </Campo>
            <Campo id="pedido-comissao" rotulo="Comissão %" obrigatorio erro={erros.comissaoPercentual}>
              <input {...doCampo('pedido-comissao', erros.comissaoPercentual)} type="number" value={v.comissaoPercentual} onChange={mudar('comissaoPercentual')} required min="0" step="0.01" placeholder="Ex: 8" />
            </Campo>
          </div>

          <Grupo>Preposto</Grupo>
          <SeletorPreposto
            value={v.prepostoId}
            onChange={(prepostoId) => setV((atual) => ({ ...atual, prepostoId, percentualPreposto: prepostoId ? atual.percentualPreposto : '' }))}
            vinculado={vinculado}
            percentual={v.percentualPreposto}
            onPercentualChange={(percentualPreposto) => setV((atual) => ({ ...atual, percentualPreposto }))}
            erro={erros.prepostoId}
            erroPercentual={erros.comissaoPrepostoPercentual}
          />
        </div>

        <div className="flex lg:w-[260px] lg:shrink-0">
          <ResumoPedidoModal
            quantidade={v.quantidade}
            valorTotal={v.valorTotal}
            comissaoPercentual={v.comissaoPercentual}
            comPreposto={!!v.prepostoId}
            percentualPreposto={v.percentualPreposto}
            oculto={oculto}
          />
        </div>
      </div>

      {aviso?.(v)}

      {erroGeral && (
        <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span className="wrap-anywhere">{erroGeral}</span>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={onFechar} disabled={salvando} className={`${BOTAO} border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
          Cancelar
        </button>
        <button type="submit" disabled={salvando} className={`${BOTAO} bg-acao text-white hover:bg-acao-hover`}>
          {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          {textoSalvar}
        </button>
      </div>
    </form>
  )
}
