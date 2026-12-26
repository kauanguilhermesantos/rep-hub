import { Archive, ArchiveRestore, Calendar, Edit2, Package, Trash2, X } from "lucide-react";
import { CONTAGEM_OCULTA } from '@/lib/useOcultarValores'
import { useState } from "react";
import { ApiError } from "@/lib/ApiError";

// Interface para tipagem das marcas
export interface Marca {
  id: string
  nome: string
  dataCadastro: string
  totalPedidos: number
  ativa: boolean
}

// Modal de Edição
export const EditModal = ({
  isOpen,
  onClose,
  marca,
  onSave
}: {
  isOpen: boolean
  onClose: () => void
  marca: Marca | null
  onSave: (id: string, novoNome: string) => Promise<void>
}) => {
  const [nome, setNome] = useState(marca?.nome || '')
  const [erro, setErro] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  if (!isOpen || !marca) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    setFieldErrors({})

    if (!nome.trim()) return

    setSalvando(true)
    try {
      await onSave(marca.id, nome)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar a marca')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="editar-marca-titulo" className="bg-white rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto animate-fade-in">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100">
          <h3 id="editar-marca-titulo" className="text-lg font-semibold text-gray-800">Editar Marca</h3>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} className="text-gray-500" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6">
          <div className="mb-4">
            <label htmlFor="editar-marca-nome" className="block text-sm font-medium text-gray-700 mb-2">
              Nome da Marca
            </label>
            <input
              id="editar-marca-nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 outline-none transition-colors ${
                fieldErrors.nome
                  ? "border-red-400 focus:ring-red-400 focus:border-red-400"
                  : "border-gray-300 focus:ring-blue-500 focus:border-blue-500"
              }`}
              placeholder="Digite o nome da marca"
              autoFocus
              aria-describedby={fieldErrors.nome ? 'editar-marca-nome-erro' : undefined}
              aria-invalid={!!fieldErrors.nome}
            />
            {fieldErrors.nome && (
              <p id="editar-marca-nome-erro" className="text-xs text-red-600 mt-1">{fieldErrors.nome}</p>
            )}
          </div>

          {erro && <p className="text-sm text-red-600 mb-4">{erro}</p>}

          <div className="flex gap-3">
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
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// modal de excluir marca
export const DeleteModal = ({
  isOpen,
  onClose,
    marca,
    onDelete
}: {
  isOpen: boolean
  onClose: () => void
    marca: Marca | null
    onDelete: (id: string) => void
}) => {
    if (!isOpen || !marca) return null

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-modal="true" aria-labelledby="excluir-marca-titulo" className="bg-white rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto animate-fade-in">
                <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100">
                    <h3 id="excluir-marca-titulo" className="text-lg font-semibold text-gray-800">Excluir Marca</h3>
                    <button
                        onClick={onClose}
                        aria-label="Fechar"
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        <X size={20} className="text-gray-500" aria-hidden="true" />
                    </button>
                </div>
                <div className="p-4 sm:p-6">
                    <p className="text-gray-700 mb-6 wrap-break-word">Tem certeza que deseja excluir a marca <span className="font-semibold">{marca.nome}</span>? Esta ação não pode ser desfeita.</p>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={() => {
                                onDelete(marca.id)
                                onClose()
                            }}
                            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                        >
                            Excluir
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default function MarcaCard({ marca, onEdit, onDelete, onAlternarStatus, oculto = false }: { marca: Marca, onEdit: (marca: Marca) => void, onDelete: (id: string) => void, onAlternarStatus: (marca: Marca) => void, oculto?: boolean }) {
    return (
    <div data-testid="marca-card" className={`bg-white rounded-xl ${marca.ativa ? '' : 'opacity-70'} shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200 min-w-0`}>
      <div className="p-4 sm:p-6">
        {/* Cabeçalho do Card */}
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            {/* Avatar com gradiente */}
            <div className={`w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-xl ${marca.ativa ? 'bg-blue-500' : 'bg-gray-400'} flex items-center justify-center text-white font-bold text-xl shadow-sm`}>
              {marca.nome.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-gray-800 text-lg truncate" title={marca.nome}>{marca.nome}</h3>
              {!marca.ativa && (
                <span className="inline-block text-xs font-medium text-gray-600 bg-gray-100 rounded px-2 py-0.5 mt-1">Inativa</span>
              )}
              <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                <Calendar size={14} />
                <span>{marca.dataCadastro}</span>
              </div>
            </div>
          </div>

          {/* Botões de ação */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onEdit(marca)}
              className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="Editar marca"
            >
              <Edit2 size={18} />
            </button>
            <button
              onClick={() => onAlternarStatus(marca)}
              className="p-2 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
              title={marca.ativa ? 'Inativar marca' : 'Reativar marca'}
              aria-label={marca.ativa ? 'Inativar marca' : 'Reativar marca'}
            >
              {marca.ativa ? <Archive size={18} /> : <ArchiveRestore size={18} />}
            </button>
            <button
              onClick={() => onDelete(marca.id)}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Excluir marca"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {/* Informações da marca */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
          <div className="flex items-center gap-2 text-gray-600">
            <Package size={18} className="text-gray-400" />
            <span className="text-sm font-medium">Total de pedidos</span>
          </div>
          <span
            className="font-semibold text-gray-800 text-lg"
            aria-label={oculto ? 'Valor oculto' : undefined}
          >
            {oculto ? CONTAGEM_OCULTA : marca.totalPedidos}
          </span>
        </div>
      </div>
    </div>
  )
}