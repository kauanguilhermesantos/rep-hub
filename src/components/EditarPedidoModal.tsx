'use client'

import { useState, useEffect } from 'react'
import { X, Package, User, DollarSign, Tag, Percent, Calendar } from 'lucide-react'
import SeletorEstadoCidade from '@/components/SeletorEstadoCidade'
import SeletorPreposto from '@/components/SeletorPreposto'
import { Marca } from '@/components/MarcaCard'
import { Pedido } from '@/app/(app)/pedidos/page'
import { PedidoFormPayload } from '@/services/pedidoService'
import { ApiError } from '@/lib/ApiError'
import { validarPedido } from '@/lib/validacaoPedido'
import { hojeIso } from '@/lib/formatoHora'

interface EditarPedidoModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, payload: PedidoFormPayload) => Promise<void>
  pedido: Pedido | null
  marcas: Marca[]
}

export default function EditarPedidoModal({ isOpen, onClose, onSave, pedido, marcas }: EditarPedidoModalProps) {
  const [data, setData] = useState('')
  const [cliente, setCliente] = useState('')
  const [marcaId, setMarcaId] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [valorTotal, setValorTotal] = useState('')
  const [comissaoPercentual, setComissaoPercentual] = useState('')
  const [condicaoPagamento, setCondicaoPagamento] = useState('')
  const [estado, setEstado] = useState('')
  const [cidade, setCidade] = useState('')
  const [prepostoId, setPrepostoId] = useState('')
  const [percentualPreposto, setPercentualPreposto] = useState('')
  const [erro, setErro] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  // Preencher o formulário quando o pedido for carregado
  useEffect(() => {
    if (pedido) {
      setData(pedido.dataCadastroIso)
      setCliente(pedido.cliente)
      setMarcaId(pedido.marcaId)
      setQuantidade(pedido.pares.toString())
      setValorTotal(pedido.valorTotal.toString())
      setComissaoPercentual(pedido.comissaoPercentual.toString())
      setCondicaoPagamento(pedido.condicaoPagamento)
      setEstado(pedido.estado ?? '')
      setCidade(pedido.cidade ?? '')
      setPrepostoId(pedido.prepostoId ?? '')
      setPercentualPreposto(pedido.comissaoPrepostoPercentual?.toString() ?? '')
      setErro('')
      setFieldErrors({})
    }
  }, [pedido])

  if (!isOpen || !pedido) return null

  const valorTotalNum = parseFloat(valorTotal) || 0
  const comissaoNum = parseFloat(comissaoPercentual) || 0
  const valorComissaoCalculado = (valorTotalNum * comissaoNum) / 100

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setFieldErrors({})

    const erros = validarPedido(
      { data, cliente, estado, cidade, marcaId, quantidade, valorTotal, comissaoPercentual, prepostoId, percentualPreposto },
      { exigirLocal: false }
    )
    if (Object.keys(erros).length > 0) {
      setFieldErrors(erros)
      return
    }

    setSalvando(true)
    try {
      await onSave(pedido!.id, {
        data,
        marcaId,
        cliente,
        quantPares: parseInt(quantidade) || 0,
        valorTotal: valorTotalNum,
        comissaoPercentual: comissaoNum,
        valorComissao: valorComissaoCalculado,
        condicaoPagamento,
        estado: estado || undefined,
        cidade: cidade || undefined,
        prepostoId,
        comissaoPrepostoPercentual: parseFloat(percentualPreposto),
      })
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar as alterações')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="editar-pedido-titulo" className="bg-white rounded-xl max-w-md w-full animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Package className="text-blue-600" size={24} />
            <h3 id="editar-pedido-titulo" className="text-lg font-semibold text-gray-800">Editar Pedido</h3>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X size={20} className="text-gray-500" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-4">
          <div>
            <label htmlFor="editar-pedido-data" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Calendar size={16} />
                <span>Data do Pedido <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="editar-pedido-data"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              required
              max={hojeIso()}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.data
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors.data ? 'editar-pedido-data-erro' : undefined}
              aria-invalid={!!fieldErrors.data}
            />
            {fieldErrors.data && (
              <p id="editar-pedido-data-erro" className="text-xs text-red-600 mt-1">{fieldErrors.data}</p>
            )}
          </div>

          <div>
            <label htmlFor="editar-pedido-cliente" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <User size={16} />
                <span>Cliente <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="editar-pedido-cliente"
              type="text"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              required
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.cliente
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors.cliente ? 'editar-pedido-cliente-erro' : undefined}
              aria-invalid={!!fieldErrors.cliente}
            />
            {fieldErrors.cliente && (
              <p id="editar-pedido-cliente-erro" className="text-xs text-red-600 mt-1">{fieldErrors.cliente}</p>
            )}
          </div>

          <SeletorEstadoCidade
            estado={estado}
            cidade={cidade}
            onChange={(uf, nome) => {
              setEstado(uf)
              setCidade(nome)
            }}
            erroEstado={fieldErrors.estado}
            erroCidade={fieldErrors.cidade}
          />

          <div>
            <label htmlFor="editar-pedido-marca" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Tag size={16} />
                <span>Marca <span className="text-red-500">*</span></span>
              </div>
            </label>
            <select
              id="editar-pedido-marca"
              value={marcaId}
              onChange={(e) => setMarcaId(e.target.value)}
              required
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors bg-white ${
                fieldErrors['marca.id']
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors['marca.id'] ? 'editar-pedido-marca-erro' : undefined}
              aria-invalid={!!fieldErrors['marca.id']}
            >
              <option value="">Selecione uma marca</option>
              {marcas.map(marca => (
                <option key={marca.id} value={marca.id}>{marca.nome}</option>
              ))}
            </select>
            {fieldErrors['marca.id'] && (
              <p id="editar-pedido-marca-erro" className="text-xs text-red-600 mt-1">{fieldErrors['marca.id']}</p>
            )}
          </div>

          <SeletorPreposto
            value={prepostoId}
            onChange={setPrepostoId}
            vinculado={pedido.prepostoId ? { id: pedido.prepostoId, nome: pedido.prepostoNome } : undefined}
            percentual={percentualPreposto}
            onPercentualChange={setPercentualPreposto}
            erroPercentual={fieldErrors.comissaoPrepostoPercentual}
            erro={fieldErrors.prepostoId}
            valorTotal={valorTotalNum}
            valorComissao={valorComissaoCalculado}
          />

          <div>
            <label htmlFor="editar-pedido-quantidade" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Package size={16} />
                <span>Quantidade de Pares <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="editar-pedido-quantidade"
              type="number"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              required
              min="1"
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.quantPares
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors.quantPares ? 'editar-pedido-quantidade-erro' : undefined}
              aria-invalid={!!fieldErrors.quantPares}
            />
            {fieldErrors.quantPares && (
              <p id="editar-pedido-quantidade-erro" className="text-xs text-red-600 mt-1">{fieldErrors.quantPares}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="editar-pedido-valor" className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-1">
                  <DollarSign size={16} />
                  <span>Valor Total <span className="text-red-500">*</span></span>
                </div>
              </label>
              <input
                id="editar-pedido-valor"
                type="number"
                value={valorTotal}
                onChange={(e) => setValorTotal(e.target.value)}
                required
                min="0"
                step="0.01"
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                  fieldErrors.valorTotal
                    ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                    : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
                }`}
                aria-describedby={fieldErrors.valorTotal ? 'editar-pedido-valor-erro' : undefined}
                aria-invalid={!!fieldErrors.valorTotal}
              />
              {fieldErrors.valorTotal && (
                <p id="editar-pedido-valor-erro" className="text-xs text-red-600 mt-1">{fieldErrors.valorTotal}</p>
              )}
            </div>
            <div>
              <label htmlFor="editar-pedido-comissao" className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-1">
                  <Percent size={16} />
                  <span>Comissão % <span className="text-red-500">*</span></span>
                </div>
              </label>
              <input
                id="editar-pedido-comissao"
                type="number"
                value={comissaoPercentual}
                onChange={(e) => setComissaoPercentual(e.target.value)}
                required
                min="0"
                step="0.1"
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                  fieldErrors.comissaoPercentual
                    ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                    : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
                }`}
                aria-describedby={fieldErrors.comissaoPercentual ? 'editar-pedido-comissao-erro' : undefined}
                aria-invalid={!!fieldErrors.comissaoPercentual}
              />
              {fieldErrors.comissaoPercentual && (
                <p id="editar-pedido-comissao-erro" className="text-xs text-red-600 mt-1">{fieldErrors.comissaoPercentual}</p>
              )}
            </div>
          </div>

          {valorTotalNum > 0 && comissaoNum > 0 && (
            <p className="text-xs text-gray-500">
              Comissão calculada:{' '}
              <strong>
                {valorComissaoCalculado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </strong>
            </p>
          )}

          <div>
            <label htmlFor="editar-pedido-condicao" className="block text-sm font-medium text-gray-700 mb-2">
              Condição de Pagamento <span className="text-xs font-normal text-gray-400">(opcional)</span>
            </label>
            <input
              id="editar-pedido-condicao"
              type="text"
              value={condicaoPagamento}
              onChange={(e) => setCondicaoPagamento(e.target.value)}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.condicaoPagamento
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors.condicaoPagamento ? 'editar-pedido-condicao-erro' : undefined}
              aria-invalid={!!fieldErrors.condicaoPagamento}
            />
            {fieldErrors.condicaoPagamento && (
              <p id="editar-pedido-condicao-erro" className="text-xs text-red-600 mt-1">{fieldErrors.condicaoPagamento}</p>
            )}
          </div>

          <div className="bg-gray-50 p-3 rounded-lg">
            <p className="text-xs text-gray-500">
              ID do Pedido: <span className="font-mono text-gray-700">{pedido.id}</span>
            </p>
          </div>

          <p className="text-xs text-gray-500"><span className="text-red-500">*</span> Campos obrigatórios</p>

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {salvando ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}