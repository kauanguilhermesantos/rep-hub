'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2, Plus, Tag } from 'lucide-react'
import Campo, { classeCampo, doCampo } from '@/components/Campo'
import Chips from '@/components/Chips'
import { Bloco, Carregando } from '@/components/Esqueleto'
import { ICONES } from '@/components/ListasViagem'
import Modal from '@/components/Modal'
import PainelImpacto from '@/components/PainelImpacto'
import { subtrair } from '@/lib/acerto'
import { ApiError } from '@/lib/ApiError'
import { Despesa, DespesaPayload, FORMAS_PAGAMENTO, FormaPagamento, interpretarValor } from '@/services/despesasService'
import { CategoriaDespesa, criarCategoria, listarCategorias, MAX_NOME_CATEGORIA, validarNomeCategoria } from '@/services/categoriasService'
import { notificar } from '@/services/notificacoesService'
import type { Viagem } from '@/services/viagensService'
import { hojeIso } from '@/lib/formatoHora'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { impactoNaViagem } from '@/lib/impactoViagem'
import { VALOR_OCULTO } from '@/lib/useOcultarValores'

interface DespesaModalProps {
  isOpen: boolean
  onClose: () => void
  viagem: Viagem
  oculto: boolean
  // Se informada, o modal edita essa despesa; senão, cadastra uma nova
  despesa?: Despesa | null
  // Deve lançar erro em caso de falha (a mensagem do backend é exibida aqui)
  onSave: (payload: DespesaPayload) => Promise<void>
}

const MAX_DESCRICAO = 200
const MAX_OBSERVACOES = 500

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 max-md:px-3'

function valorParaCampo(valor: number): string {
  return valor.toFixed(2).replace('.', ',')
}

export default function DespesaModal({ isOpen, onClose, viagem, oculto, despesa, onSave }: DespesaModalProps) {
  const editando = !!despesa

  const [categoria, setCategoria] = useState('') // id da categoria
  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [carregandoCategorias, setCarregandoCategorias] = useState(false)
  const [erroCategorias, setErroCategorias] = useState('')
  const [novaAberta, setNovaAberta] = useState(false)
  const [nomeNovaCategoria, setNomeNovaCategoria] = useState('')
  const [erroNovaCategoria, setErroNovaCategoria] = useState('')
  const [criandoCategoria, setCriandoCategoria] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState('')
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento | ''>('')
  const [observacoes, setObservacoes] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)
  const enviando = useRef(false)
  const formulario = useRef<HTMLFormElement>(null)
  const focarErro = useRef(false)

  // Só depois de tentar salvar: no celular o campo com erro pode estar fora da tela
  useEffect(() => {
    if (!focarErro.current) return
    focarErro.current = false
    const alvo = formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    ;(alvo?.querySelector<HTMLElement>('input') ?? alvo)?.focus()
  }, [erros])

  const limpar = (campo: string) => setErros((atuais) => ({ ...atuais, [campo]: '' }))

  const carregarCategorias = useCallback(async () => {
    setCarregandoCategorias(true)
    setErroCategorias('')
    try {
      setCategorias(await listarCategorias())
    } catch (err) {
      setErroCategorias(err instanceof Error ? err.message : 'Não foi possível carregar as categorias')
    } finally {
      setCarregandoCategorias(false)
    }
  }, [])

  // Preenche (ou zera) o formulário toda vez que o modal abre
  useEffect(() => {
    if (!isOpen) return
    carregarCategorias()
    setNovaAberta(false)
    setNomeNovaCategoria('')
    setErroNovaCategoria('')
    setCategoria(despesa?.categoria ?? '')
    setDescricao(despesa?.descricao ?? '')
    setValor(despesa ? valorParaCampo(despesa.valor) : '')
    setData(despesa?.data?.slice(0, 10) ?? hojeIso())
    setFormaPagamento(despesa?.formaPagamento ?? '')
    setObservacoes(despesa?.observacoes ?? '')
    setErros({})
    setErroGeral('')
    setSalvando(false)
    enviando.current = false
  }, [isOpen, despesa, carregarCategorias])

  function validar(): Record<string, string> {
    const novos: Record<string, string> = {}
    if (!categoria) novos.categoria = 'Selecione uma categoria'

    if (!descricao.trim()) novos.descricao = 'A descrição é obrigatória'
    else if (descricao.trim().length > MAX_DESCRICAO) novos.descricao = `A descrição deve ter no máximo ${MAX_DESCRICAO} caracteres`

    const numero = interpretarValor(valor)
    if (!valor.trim()) novos.valor = 'O valor é obrigatório'
    else if (numero === null) novos.valor = 'Informe um valor válido, com no máximo 2 casas decimais'
    else if (numero <= 0) novos.valor = 'O valor deve ser maior que zero'
    else if (numero >= 100000000) novos.valor = 'Valor muito alto'

    if (!data) novos.data = 'A data da despesa é obrigatória'
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) novos.data = 'Informe uma data válida'
    else if (data > hojeIso()) novos.data = 'A data da despesa não pode ser futura'

    if (!formaPagamento) novos.formaPagamento = 'Selecione a forma de pagamento'

    if (observacoes.length > MAX_OBSERVACOES) novos.observacoes = `As observações devem ter no máximo ${MAX_OBSERVACOES} caracteres`
    return novos
  }

  async function criarNovaCategoria() {
    const erroNome = validarNomeCategoria(nomeNovaCategoria)
    if (erroNome) {
      setErroNovaCategoria(erroNome)
      return
    }
    setCriandoCategoria(true)
    setErroNovaCategoria('')
    try {
      const nova = await criarCategoria(nomeNovaCategoria.trim())
      // Atualiza a lista a partir do backend e já deixa a nova categoria selecionada
      await carregarCategorias()
      setCategoria(nova.id)
      setNomeNovaCategoria('')
      setNovaAberta(false)
      limpar('categoria')
      notificar.sucesso(`Categoria "${nova.nome}" criada.`)
    } catch (err) {
      setErroNovaCategoria(err instanceof Error ? err.message : 'Não foi possível criar a categoria')
    } finally {
      setCriandoCategoria(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (enviando.current) return

    setErroGeral('')
    const novos = validar()
    focarErro.current = true
    setErros(novos)
    if (Object.keys(novos).length > 0) return

    enviando.current = true
    setSalvando(true)
    try {
      await onSave({
        categoria,
        descricao: descricao.trim(),
        valor: interpretarValor(valor) as number,
        data,
        formaPagamento: formaPagamento as FormaPagamento,
        observacoes: observacoes.trim() ? observacoes.trim() : null,
      })
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        focarErro.current = true
        setErros(err.fieldErrors)
      }
      setErroGeral(err instanceof Error ? err.message : 'Não foi possível salvar a despesa')
    } finally {
      enviando.current = false
      setSalvando(false)
    }
  }

  const moeda = (v: number) => (oculto ? VALOR_OCULTO : formatarMoeda(v))
  const numero = interpretarValor(valor) ?? 0
  // Editando, a conta parte da viagem sem esta despesa
  const semEsta = subtrair(viagem.totalDespesas, despesa?.valor ?? 0)
  const depois = impactoNaViagem(viagem, { despesas: subtrair(numero, despesa?.valor ?? 0) })

  const opcoes = categorias.map((c) => ({ valor: c.id, nome: c.nome, Icone: ICONES[c.id] ?? Tag }))
  // Despesa antiga cuja categoria não existe mais, ou lista que não carregou: a escolha atual continua visível
  if (despesa && !carregandoCategorias && !categorias.some((c) => c.id === despesa.categoria)) {
    opcoes.push({ valor: despesa.categoria, nome: despesa.categoriaNome, Icone: ICONES[despesa.categoria] ?? Tag })
  }

  return (
    <Modal isOpen={isOpen} onClose={salvando ? () => {} : onClose} title={editando ? 'Editar despesa' : 'Nova despesa'} rotulo={viagem.titulo} larguraMaxima="max-w-[900px]">
      <form ref={formulario} onSubmit={handleSubmit} noValidate className="flex flex-col gap-[18px]">
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-[18px]">
            <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>

            {carregandoCategorias && categorias.length === 0 ? (
              <Carregando rotulo="Carregando categorias…">
                <Bloco className="mb-2 h-5 w-20" />
                <div className="flex flex-wrap gap-2">
                  {['w-32', 'w-36', 'w-36', 'w-28', 'w-40', 'w-24', 'w-36'].map((largura, i) => <Bloco key={i} className={`h-11 xl:h-10 ${largura}`} />)}
                </div>
              </Carregando>
            ) : (
              <Chips id="desp-categoria" rotulo="Categoria" opcoes={opcoes} valor={categoria} erro={erros.categoria} onChange={(id) => { setCategoria(id); limpar('categoria') }}>
                <button
                  type="button"
                  aria-expanded={novaAberta}
                  onClick={() => { setNovaAberta(!novaAberta); setErroNovaCategoria('') }}
                  className="inline-flex min-h-11 items-center gap-1.5 border border-dashed border-[#93b4ff] bg-white px-3.5 text-sm font-semibold text-marca transition-colors hover:bg-gray-100 xl:min-h-10"
                >
                  <Plus size={16} aria-hidden="true" />
                  Nova categoria
                </button>
              </Chips>
            )}

            {erroCategorias && (
              <p role="alert" className="text-[13px] font-medium text-perigo">
                {erroCategorias}{' '}
                <button type="button" className="min-h-11 underline" onClick={carregarCategorias}>Tentar novamente</button>
              </p>
            )}

            {novaAberta && (
              <div className="flex flex-col gap-2 border border-gray-200 bg-[#f8fafc] p-3.5">
                <label htmlFor="desp-nova-categoria" className="text-sm font-medium text-gray-700">Nome da nova categoria</label>
                <div className="flex gap-2">
                  <input
                    {...doCampo('desp-nova-categoria', erroNovaCategoria)}
                    type="text"
                    autoFocus
                    value={nomeNovaCategoria}
                    onChange={(e) => { setNomeNovaCategoria(e.target.value); setErroNovaCategoria('') }}
                    onKeyDown={(e) => {
                      // Enter cria a categoria sem enviar o formulário de despesa
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        if (!criandoCategoria) criarNovaCategoria()
                      }
                    }}
                    maxLength={MAX_NOME_CATEGORIA}
                    placeholder="Ex.: Pedágio"
                  />
                  <button type="button" onClick={criarNovaCategoria} disabled={criandoCategoria} className={`${BOTAO} shrink-0 bg-acao text-white hover:bg-acao-hover`}>
                    {criandoCategoria && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                    Criar
                  </button>
                </div>
                {erroNovaCategoria && <p id="desp-nova-categoria-erro" role="alert" className="text-[13px] font-medium text-perigo">{erroNovaCategoria}</p>}
              </div>
            )}

            <Campo id="desp-descricao" rotulo="Descrição" obrigatorio erro={erros.descricao}>
              <input {...doCampo('desp-descricao', erros.descricao)} type="text" maxLength={MAX_DESCRICAO} placeholder="Ex.: Almoço com cliente" value={descricao} onChange={(e) => { setDescricao(e.target.value); limpar('descricao') }} required />
            </Campo>

            <div className="grid grid-cols-2 items-start gap-3">
              <Campo id="desp-valor" rotulo="Valor" obrigatorio erro={erros.valor}>
                <div className="relative">
                  <span aria-hidden="true" className="absolute inset-y-0 left-3.5 flex items-center text-[15px] text-gray-500">R$</span>
                  <input {...doCampo('desp-valor', erros.valor)} className={`${classeCampo(erros.valor)} pl-[42px]! font-bold`} type="text" inputMode="decimal"
                    autoComplete="off" placeholder="0,00" value={valor} onChange={(e) => { setValor(e.target.value); limpar('valor') }} required />
                </div>
              </Campo>
              <Campo id="desp-data" rotulo="Data" obrigatorio erro={erros.data}>
                <input {...doCampo('desp-data', erros.data)} type="date" value={data} max={hojeIso()} onChange={(e) => { setData(e.target.value); limpar('data') }} required />
              </Campo>
            </div>

            <Chips
              id="desp-forma-pagamento"
              rotulo="Forma de pagamento"
              opcoes={Object.entries(FORMAS_PAGAMENTO).map(([id, nome]) => ({ valor: id, nome }))}
              valor={formaPagamento}
              erro={erros.formaPagamento}
              onChange={(forma) => { setFormaPagamento(forma as FormaPagamento); limpar('formaPagamento') }}
            />

            <Campo id="desp-obs" rotulo="Observações" obrigatorio={false} erro={erros.observacoes}>
              <textarea {...doCampo('desp-obs', erros.observacoes)} className={`${classeCampo(erros.observacoes)} h-auto! resize-y py-2.5`} rows={3} maxLength={MAX_OBSERVACOES}
                placeholder="Ex.: nota fiscal na pasta azul" value={observacoes} onChange={(e) => { setObservacoes(e.target.value); limpar('observacoes') }} />
              <span className="self-end text-xs text-gray-500">{observacoes.length}/{MAX_OBSERVACOES}</span>
            </Campo>
          </div>

          <PainelImpacto
            titulo="Impacto na viagem"
            nota="Atualiza enquanto você preenche."
            linhas={[
              { rotulo: editando ? 'Sem esta despesa' : 'Despesas até agora', valor: moeda(semEsta) },
              { rotulo: 'Esta despesa', valor: `+ ${moeda(numero)}` },
              { rotulo: 'Despesas depois', valor: moeda(depois.despesas) },
            ]}
            lucroAntes={viagem.lucro}
            depois={depois}
            oculto={oculto}
          />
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
            {editando ? 'Salvar alterações' : 'Adicionar despesa'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
