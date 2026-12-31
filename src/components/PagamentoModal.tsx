'use client'

import { useRef, useState } from 'react'
import { AlertCircle, HandCoins, Loader2 } from 'lucide-react'
import Campo, { classeCampo, doCampo } from '@/components/Campo'
import Modal from '@/components/Modal'
import ModalConfirmacao from '@/components/ModalConfirmacao'
import { subtrair } from '@/lib/acerto'
import { ApiError } from '@/lib/ApiError'
import { formatarDataIso, hojeIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'
import { interpretarValor } from '@/services/despesasService'
import { notificar } from '@/services/notificacoesService'
import {
  editarPagamento, excluirPagamento, FormaComissao, FORMAS_COMISSAO, PagamentoComissao, Preposto, registrarPagamento,
} from '@/services/prepostoService'

const MAX_OBSERVACAO = 80 // mesmo limite do PagamentoComissaoRequest no backend

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 max-md:px-3'

interface PagamentoModalProps {
  preposto: Preposto
  /** Se informado, edita esse pagamento; senão, registra um novo */
  pagamento?: PagamentoComissao
  /** Quanto falta pagar; o servidor confere de novo ao salvar */
  saldo: number
  oculto?: boolean
  onClose: () => void
  onSalvo: (pagamento: PagamentoComissao) => void
}

const paraCampo = (valor: number) => valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })

export default function PagamentoModal({ preposto, pagamento, saldo, oculto = false, onClose, onSalvo }: PagamentoModalProps) {
  const [valor, setValor] = useState(pagamento ? paraCampo(pagamento.valor) : '')
  const [data, setData] = useState(pagamento?.data ?? hojeIso())
  const [forma, setForma] = useState<FormaComissao>(pagamento?.forma ?? 'PIX')
  const [observacao, setObservacao] = useState(pagamento?.observacao ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)
  const enviando = useRef(false) // o estado só bloqueia o botão na próxima renderização

  const numero = interpretarValor(valor)
  // Editando, o que falta é contado sem este pagamento; com pagamento a mais, o valor só pode ficar igual ou diminuir
  const falta = pagamento ? subtrair(saldo, -pagamento.valor) : saldo
  const limite = pagamento ? Math.max(falta, pagamento.valor) : saldo
  const depois = subtrair(falta, numero ?? 0)
  const moeda = (n: number) => (oculto ? VALOR_OCULTO : formatarMoeda(n))
  const limpar = (campo: string) => setErros((atuais) => ({ ...atuais, [campo]: '' }))

  function validar(): Record<string, string> {
    const novos: Record<string, string> = {}
    if (!valor.trim()) novos.valor = 'O valor é obrigatório'
    else if (numero === null) novos.valor = 'Informe um valor válido, com no máximo 2 casas decimais'
    else if (numero <= 0) novos.valor = 'Informe um valor maior que zero'
    else if (numero > limite) novos.valor = pagamento
      ? `O valor não pode passar de ${moeda(limite)}`
      : `O valor não pode passar do que falta pagar (${moeda(saldo)})`

    if (!data) novos.data = 'A data é obrigatória'
    else if (data > hojeIso()) novos.data = 'A data não pode ser futura'
    else if (data < preposto.dataInicio) novos.data = 'A data não pode ser anterior ao início do preposto'
    return novos
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (enviando.current) return
    setErroGeral('')
    const novos = validar()
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    enviando.current = true
    setSalvando(true)
    try {
      const payload = { valor: numero!, data, forma, observacao: observacao.trim() || undefined }
      const salvo = pagamento ? await editarPagamento(preposto.id, pagamento.id, payload) : await registrarPagamento(preposto.id, payload)
      notificar.sucesso(pagamento ? 'Pagamento atualizado com sucesso.' : 'Pagamento registrado com sucesso.')
      onSalvo(salvo)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErros(err.fieldErrors)
      setErroGeral(err instanceof Error ? err.message : 'Não foi possível salvar o pagamento')
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  const conta = 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm text-azul-claro'

  return (
    <Modal isOpen onClose={salvando ? () => {} : onClose} title={pagamento ? 'Editar pagamento' : 'Registrar pagamento'} rotulo={preposto.nome} larguraMaxima="max-w-[680px]">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-[18px]">
        <div className="flex flex-col gap-[18px] md:flex-row md:gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>
            <Campo id="pg-valor" rotulo="Valor pago" obrigatorio erro={erros.valor}>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <span aria-hidden="true" className="absolute inset-y-0 left-3.5 flex items-center text-[15px] text-gray-500">R$</span>
                  <input {...doCampo('pg-valor', erros.valor)} className={`${classeCampo(erros.valor)} pl-[42px]! font-bold`} type="text" inputMode="decimal"
                    autoComplete="off" placeholder="0,00" value={valor} onChange={(e) => { setValor(e.target.value); limpar('valor') }} required />
                </div>
                {falta > 0 && (
                  <button
                    type="button"
                    onClick={() => { setValor(paraCampo(falta)); limpar('valor') }}
                    className="min-h-11 shrink-0 border border-gray-300 bg-white px-3.5 text-sm font-semibold text-marca transition-colors hover:bg-gray-100"
                  >
                    Pagar tudo
                  </button>
                )}
              </div>
            </Campo>
            <div className="grid grid-cols-2 items-start gap-3">
              <Campo id="pg-data" rotulo="Data" obrigatorio erro={erros.data}>
                <input {...doCampo('pg-data', erros.data)} type="date" value={data} min={preposto.dataInicio} max={hojeIso()} onChange={(e) => { setData(e.target.value); limpar('data') }} required />
              </Campo>
              <Campo id="pg-forma" rotulo="Forma" obrigatorio erro={erros.forma}>
                <select {...doCampo('pg-forma', erros.forma)} value={forma} onChange={(e) => { setForma(e.target.value as FormaComissao); limpar('forma') }}>
                  {Object.entries(FORMAS_COMISSAO).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                </select>
              </Campo>
            </div>
            <Campo id="pg-obs" rotulo="Observação" obrigatorio={false} erro={erros.observacao}>
              <input {...doCampo('pg-obs', erros.observacao)} type="text" maxLength={MAX_OBSERVACAO} placeholder="Ex.: parte de outubro" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </Campo>
          </div>

          <aside aria-label="Como fica o acerto" className="flex flex-col gap-3.5 bg-titulo p-4 text-white md:w-60 md:shrink-0 md:p-6">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-medio">
              <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
              Como fica
            </p>
            <p className={conta}><span>{pagamento ? 'Sem este pagamento' : 'Falta hoje'}</span><strong className="whitespace-nowrap text-white">{moeda(falta)}</strong></p>
            <p className={conta}><span>Pagamento</span><strong className="whitespace-nowrap text-white">− {moeda(numero ?? 0)}</strong></p>
            <div className="mt-auto flex flex-col gap-1 border-t border-[#22356a] pt-3.5">
              <p className="text-sm text-azul-claro">{depois < 0 && (numero ?? 0) <= limite ? 'Pago a mais' : 'Vai faltar'}</p>
              <p aria-live="polite" className="text-2xl leading-[34px] font-extrabold tracking-[-0.03em] whitespace-nowrap">
                {(numero ?? 0) > limite ? '—' : moeda(Math.abs(depois))}
              </p>
            </div>
          </aside>
        </div>

        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{erroGeral}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} disabled={salvando} className={`${BOTAO} border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 max-md:flex-1`}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando} className={`${BOTAO} bg-acao text-white hover:bg-acao-hover max-md:flex-[1.6]`}>
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {pagamento ? 'Salvar alterações' : 'Registrar pagamento'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

interface ExcluirPagamentoProps {
  preposto: Preposto
  pagamento: PagamentoComissao
  saldo: number
  oculto: boolean
  onClose: () => void
  onExcluido: () => void
}

export function ExcluirPagamentoModal({ preposto, pagamento, saldo, oculto, onClose, onExcluido }: ExcluirPagamentoProps) {
  const moeda = (valor: number) => (
    <strong className="whitespace-nowrap text-gray-800">{oculto ? VALOR_OCULTO : formatarMoeda(valor)}</strong>
  )
  const depois = subtrair(saldo, -pagamento.valor)
  return (
    <ModalConfirmacao
      isOpen
      onClose={onClose}
      title="Excluir este pagamento?"
      confirmar="Excluir pagamento"
      onConfirmar={async () => {
        await excluirPagamento(preposto.id, pagamento.id)
        notificar.sucesso('Pagamento excluído com sucesso.')
        onExcluido()
      }}
    >
      <div className="mb-4 flex items-center gap-3.5 border border-gray-200 bg-fundo px-4 py-3.5">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center bg-selo text-marca"><HandCoins size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-lg">{moeda(pagamento.valor)}</p>
          <p className="text-[13px] leading-[18px] text-gray-500">Pago a {preposto.nome} em {formatarDataIso(pagamento.data)} · {FORMAS_COMISSAO[pagamento.forma]}</p>
        </div>
      </div>
      {saldo >= 0 ? (
        <p>O valor volta para o que falta pagar, que passa de {moeda(saldo)} para {moeda(depois)}. Os pedidos não mudam.</p>
      ) : (
        <p>
          Hoje há {moeda(-saldo)} pagos a mais. Sem este pagamento, {depois < 0 ? <>ficam {moeda(-depois)} pagos a mais</> : <>faltam {moeda(depois)} para pagar</>}. Os pedidos não mudam.
        </p>
      )}
    </ModalConfirmacao>
  )
}
