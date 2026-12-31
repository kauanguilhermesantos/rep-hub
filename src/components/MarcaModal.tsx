'use client'

import { useState } from 'react'
import { AlertCircle, Info, Loader2 } from 'lucide-react'
import Campo, { doCampo } from '@/components/Campo'
import { contagem, Marca, SiglaMarca, SituacaoMarca } from '@/components/MarcaCard'
import Modal from '@/components/Modal'
import { ApiError, erroDoCampo } from '@/lib/ApiError'

interface MarcaModalProps {
  /** Sem marca, é cadastro */
  marca?: Marca
  oculto: boolean
  onClose: () => void
  /** Deve lançar erro em caso de falha: a mensagem aparece aqui dentro */
  onSalvar: (nome: string) => Promise<void>
}

const BOTAO = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap max-md:px-3'

export default function MarcaModal({ marca, oculto, onClose, onSalvar }: MarcaModalProps) {
  const [nome, setNome] = useState(marca?.nome ?? '')
  const [erro, setErro] = useState('')
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)
  const total = marca?.totalPedidos ?? 0

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (salvando) return
    setErroGeral('')
    if (!nome.trim()) return setErro('O nome é obrigatório')
    setErro('')
    setSalvando(true)
    try {
      await onSalvar(nome.trim())
      onClose()
    } catch (err) {
      // O nome é o único campo: toda recusa da API, como a de nome repetido (texto puro), é sobre ele
      if (err instanceof ApiError) setErro(erroDoCampo(err, 'nome') ?? err.message)
      else setErroGeral('Não foi possível salvar a marca. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={salvando ? () => {} : onClose}
      title={marca ? 'Editar marca' : 'Nova marca'}
      rotulo={marca ? `Marca · desde ${marca.dataCadastro}` : 'Marca'}
      larguraMaxima="max-w-[680px]"
    >
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-3.5">
            <p className="text-[13px] text-gray-500"><span className="text-perigo">*</span> Campos obrigatórios</p>
            <p className="mt-2 border-t border-gray-200 pt-4 text-xs font-bold uppercase tracking-widest text-acao">Dados da marca</p>
            <Campo id="marca-nome" rotulo="Nome da marca" obrigatorio erro={erro}>
              <input
                {...doCampo('marca-nome', erro)}
                aria-describedby={erro ? 'marca-nome-erro' : 'marca-nome-ajuda'}
                type="text"
                value={nome}
                onChange={(e) => { setNome(e.target.value); setErro('') }}
                required
                maxLength={100}
                autoFocus
                placeholder="Ex.: Passo Firme"
              />
              {!erro && (
                <p id="marca-nome-ajuda" className="text-[13px] leading-[18px] text-gray-500">
                  {marca ? 'Use o nome como ele aparece nos seus pedidos.' : 'Aparece na lista de marcas e no cadastro de pedidos.'}
                </p>
              )}
            </Campo>
            {total > 0 && (
              <p className="flex gap-2 bg-selo px-3.5 py-3 text-[13px] leading-5 text-marca">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {total === 1 && !oculto
                    ? <>O <strong>pedido</strong> dessa marca passa a mostrar o novo nome.</>
                    : <>Os <strong>{contagem(total, oculto)} pedidos</strong> dessa marca passam a mostrar o novo nome.</>}
                </span>
              </p>
            )}
          </div>

          <aside aria-label="Prévia do card" className="flex flex-col gap-1 bg-titulo p-4 text-white md:w-60 md:shrink-0 md:p-6">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-azul-medio">
              <span aria-hidden="true" className="size-2 shrink-0 bg-azul-medio" />
              Prévia
            </p>
            <p className="mt-0.5 mb-3 text-xs text-azul-claro">{marca ? 'Como fica depois de salvar.' : 'Assim ela aparece na lista.'}</p>
            <div className="bg-white">
              <div className="flex items-center gap-3 p-3.5">
                <SiglaMarca nome={nome} ativa={marca?.ativa ?? true} />
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="truncate text-[15px] font-bold text-gray-800">{nome.trim() || 'Nome da marca'}</p>
                  <SituacaoMarca ativa={marca?.ativa ?? true} />
                </div>
              </div>
              <p className="border-t border-gray-100 px-3.5 py-2.5 text-xs text-gray-500">
                {contagem(total, oculto)} {total === 1 && !oculto ? 'pedido' : 'pedidos'} · {marca ? `desde ${marca.dataCadastro}` : 'cadastrada hoje'}
              </p>
            </div>
          </aside>
        </div>

        {erroGeral && (
          <div role="alert" className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-perigo">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{erroGeral}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} disabled={salvando} className={`${BOTAO} max-md:flex-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-100`}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando} className={`${BOTAO} max-md:flex-[1.4] bg-acao text-white hover:bg-acao-hover`}>
            {salvando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {marca ? 'Salvar alterações' : 'Cadastrar marca'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
