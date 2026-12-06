'use client'

import { useState } from 'react'
import { X, Package, User, DollarSign, Tag, Percent, Calendar } from 'lucide-react'
import SeletorEstadoCidade from '@/components/SeletorEstadoCidade'
import SeletorPreposto from '@/components/SeletorPreposto'
import { Marca } from '@/components/MarcaCard'
import { PedidoFormPayload } from '@/services/pedidoService'
import { ApiError } from '@/lib/ApiError'
import { validarPedido } from '@/lib/validacaoPedido'
import { hojeIso } from '@/lib/formatoHora'

interface NovoPedidoModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (payload: PedidoFormPayload) => Promise<void>
  marcas: Marca[]
}

export default function NovoPedidoModal({ isOpen, onClose, onSave, marcas }: NovoPedidoModalProps) {
  const [cliente, setCliente] = useState('')
  const [marcaId, setMarcaId] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [valorTotal, setValorTotal] = useState('')
  const [condicaoPagamento, setCondicaoPagamento] = useState('')
  const [comissaoPercentual, setComissaoPercentual] = useState('')
  const [estado, setEstado] = useState('')
  const [cidade, setCidade] = useState('')
  const [data, setData] = useState(hojeIso())
  const [prepostoId, setPrepostoId] = useState('')
  const [percentualPreposto, setPercentualPreposto] = useState('')
  const [erro, setErro] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  if (!isOpen) return null

  function resetar() {
    setCliente('')
    setMarcaId('')
    setQuantidade('')
    setValorTotal('')
    setCondicaoPagamento('')
    setComissaoPercentual('')
    setEstado('')
    setCidade('')
    setData(hojeIso())
    setPrepostoId('')
    setPercentualPreposto('')
    setErro('')
    setFieldErrors({})
  }

  function fechar() {
    resetar()
    onClose()
  }

  const valorTotalNum = parseFloat(valorTotal) || 0
  const comissaoNum = parseFloat(comissaoPercentual) || 0
  const valorComissaoCalculado = (valorTotalNum * comissaoNum) / 100

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setFieldErrors({})

    const erros = validarPedido(
      { data, cliente, estado, cidade, marcaId, quantidade, valorTotal, comissaoPercentual, prepostoId, percentualPreposto },
      { exigirLocal: true }
    )
    if (Object.keys(erros).length > 0) {
      setFieldErrors(erros)
      return
    }

    setSalvando(true)
    try {
      await onSave({
        marcaId,
        cliente,
        quantPares: parseInt(quantidade) || 0,
        valorTotal: valorTotalNum,
        comissaoPercentual: comissaoNum,
        valorComissao: valorComissaoCalculado,
        condicaoPagamento,
        estado,
        cidade,
        data,
        prepostoId,
        comissaoPrepostoPercentual: parseFloat(percentualPreposto),
      })
      fechar()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setErro(err instanceof Error ? err.message : 'Não foi possível criar o pedido')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="novo-pedido-titulo" className="bg-white rounded-xl max-w-md w-full animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Package className="text-blue-600" size={24} />
            <h3 id="novo-pedido-titulo" className="text-lg font-semibold text-gray-800">Novo Pedido</h3>
          </div>
          <button onClick={fechar} aria-label="Fechar" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X size={20} className="text-gray-500" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-4">
          <div>
            <label htmlFor="novo-pedido-data" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Calendar size={16} />
                <span>Data do Pedido <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="novo-pedido-data"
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
              aria-describedby={fieldErrors.data ? 'novo-pedido-data-erro' : undefined}
              aria-invalid={!!fieldErrors.data}
            />
            {fieldErrors.data && (
              <p id="novo-pedido-data-erro" className="text-xs text-red-600 mt-1">{fieldErrors.data}</p>
            )}
          </div>

          <div>
            <label htmlFor="novo-pedido-cliente" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <User size={16} />
                <span>Cliente <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="novo-pedido-cliente"
              type="text"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              required
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.cliente
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              placeholder="Nome do cliente"
              aria-describedby={fieldErrors.cliente ? 'novo-pedido-cliente-erro' : undefined}
              aria-invalid={!!fieldErrors.cliente}
            />
            {fieldErrors.cliente && (
              <p id="novo-pedido-cliente-erro" className="text-xs text-red-600 mt-1">{fieldErrors.cliente}</p>
            )}
          </div>

          <SeletorEstadoCidade
            estado={estado}
            cidade={cidade}
            onChange={(uf, nome) => {
              setEstado(uf)
              setCidade(nome)
            }}
            obrigatorio
            erroEstado={fieldErrors.estado}
            erroCidade={fieldErrors.cidade}
          />

          <div>
            <label htmlFor="novo-pedido-marca" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Tag size={16} />
                <span>Marca <span className="text-red-500">*</span></span>
              </div>
            </label>
            <select
              id="novo-pedido-marca"
              value={marcaId}
              onChange={(e) => setMarcaId(e.target.value)}
              required
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors bg-white ${
                fieldErrors['marca.id']
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              aria-describedby={fieldErrors['marca.id'] ? 'novo-pedido-marca-erro' : undefined}
              aria-invalid={!!fieldErrors['marca.id']}
            >
              <option value="">Selecione uma marca</option>
              {marcas.map(marca => (
                <option key={marca.id} value={marca.id}>{marca.nome}</option>
              ))}
            </select>
            {fieldErrors['marca.id'] && (
              <p id="novo-pedido-marca-erro" className="text-xs text-red-600 mt-1">{fieldErrors['marca.id']}</p>
            )}
            {marcas.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">
                Cadastre uma marca antes de criar um pedido.
              </p>
            )}
          </div>

          <SeletorPreposto
            value={prepostoId}
            onChange={setPrepostoId}
            percentual={percentualPreposto}
            onPercentualChange={setPercentualPreposto}
            erro={fieldErrors.prepostoId}
            erroPercentual={fieldErrors.comissaoPrepostoPercentual}
            valorTotal={valorTotalNum}
            valorComissao={valorComissaoCalculado}
          />

          <div>
            <label htmlFor="novo-pedido-quantidade" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-1">
                <Package size={16} />
                <span>Quantidade de Pares <span className="text-red-500">*</span></span>
              </div>
            </label>
            <input
              id="novo-pedido-quantidade"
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
              placeholder="Ex: 20"
              aria-describedby={fieldErrors.quantPares ? 'novo-pedido-quantidade-erro' : undefined}
              aria-invalid={!!fieldErrors.quantPares}
            />
            {fieldErrors.quantPares && (
              <p id="novo-pedido-quantidade-erro" className="text-xs text-red-600 mt-1">{fieldErrors.quantPares}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="novo-pedido-valor" className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-1">
                  <DollarSign size={16} />
                  <span>Valor Total <span className="text-red-500">*</span></span>
                </div>
              </label>
              <input
                id="novo-pedido-valor"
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
                placeholder="R$ 0,00"
                aria-describedby={fieldErrors.valorTotal ? 'novo-pedido-valor-erro' : undefined}
                aria-invalid={!!fieldErrors.valorTotal}
              />
              {fieldErrors.valorTotal && (
                <p id="novo-pedido-valor-erro" className="text-xs text-red-600 mt-1">{fieldErrors.valorTotal}</p>
              )}
            </div>
            <div>
              <label htmlFor="novo-pedido-comissao" className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-1">
                  <Percent size={16} />
                  <span>Comissão % <span className="text-red-500">*</span></span>
                </div>
              </label>
              <input
                id="novo-pedido-comissao"
                type="number"
                value={comissaoPercentual}
                onChange={(e) => setComissaoPercentual(e.target.value)}
                required
                min="0"
                step="0.01"
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                  fieldErrors.comissaoPercentual
                    ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                    : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
                }`}
                placeholder="Ex: 3,50"
                aria-describedby={fieldErrors.comissaoPercentual ? 'novo-pedido-comissao-erro' : undefined}
                aria-invalid={!!fieldErrors.comissaoPercentual}
              />
              {fieldErrors.comissaoPercentual && (
                <p id="novo-pedido-comissao-erro" className="text-xs text-red-600 mt-1">{fieldErrors.comissaoPercentual}</p>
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
            <label htmlFor="novo-pedido-condicao" className="block text-sm font-medium text-gray-700 mb-2">
              Condição de Pagamento <span className="text-xs font-normal text-gray-400">(opcional)</span>
            </label>
            <input
              id="novo-pedido-condicao"
              type="text"
              value={condicaoPagamento}
              onChange={(e) => setCondicaoPagamento(e.target.value)}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.condicaoPagamento
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              placeholder="Ex: 30 dias, à vista, 30/60 dias"
              aria-describedby={fieldErrors.condicaoPagamento ? 'novo-pedido-condicao-erro' : undefined}
              aria-invalid={!!fieldErrors.condicaoPagamento}
            />
            {fieldErrors.condicaoPagamento && (
              <p id="novo-pedido-condicao-erro" className="text-xs text-red-600 mt-1">{fieldErrors.condicaoPagamento}</p>
            )}
          </div>

          <p className="text-xs text-gray-500"><span className="text-red-500">*</span> Campos obrigatórios</p>

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={fechar}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {salvando ? 'Cadastrando...' : 'Cadastrar Pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}