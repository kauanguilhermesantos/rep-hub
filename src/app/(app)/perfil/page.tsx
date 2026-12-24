'use client'

import { useState, useEffect } from 'react'
import {
  User,
  Mail,
  Phone,
  Calendar,
  Clock,
  Save,
  Edit2,
  X,
  Globe,
  Bell,
  Moon,
  Sun,
  AlertCircle,
  Shield,
  Key,
  Trash2,
  LogOut
} from 'lucide-react'
import { Usuario } from '@/types/usuario'
import AvatarUsuario from '@/components/AvatarUsuario'
import AlterarSenhaModal from '@/components/AlterarSenhaModal'
import ExcluirContaModal from '@/components/ExcluirContaModal'
import { sair } from '@/lib/Auth'
import { getMe, updateMe } from '@/services/usuarioService'
import { ApiError } from '@/lib/ApiError'
import { isValidEmail, isValidTelefone } from '@/lib/validation'
import { formatarData, formatarDataHora } from '@/lib/formatoHora'

export default function PerfilPage() {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [formData, setFormData] = useState<Usuario | null>(null)

  const [carregando, setCarregando] = useState(true)
  const [erroCarregamento, setErroCarregamento] = useState('')

  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const [mostrarModalSenha, setMostrarModalSenha] = useState(false)
  const [mostrarModalExcluir, setMostrarModalExcluir] = useState(false)

  // Busca os dados reais do usuário logado ao carregar a página
  useEffect(() => {
    async function carregarUsuario() {
      try {
        const dados = await getMe()
        setUsuario(dados)
        setFormData(dados)
      } catch (err) {
        setErroCarregamento('Não foi possível carregar seus dados. Tente recarregar a página.')
      } finally {
        setCarregando(false)
      }
    }

    carregarUsuario()
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => (prev ? { ...prev, [name]: value } : prev))
  }

  // Preferências continuam apenas em estado local por enquanto (não persistem no backend)
  const handlePreferenciaChange = (key: string, value: any) => {
    setFormData(prev =>
      prev
        ? {
            ...prev,
            preferencias: { ...prev.preferencias!, [key]: value }
          }
        : prev
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData) return

    setMensagem(null)
    const erros: Record<string, string> = {}
    if (!formData.nomeCompleto?.trim()) erros.nomeCompleto = 'O nome completo é obrigatório'
    if (!formData.email?.trim()) erros.email = 'O e-mail é obrigatório'
    else if (!isValidEmail(formData.email)) erros.email = 'Digite um e-mail válido'
    if (!formData.telefone?.trim()) erros.telefone = 'O telefone é obrigatório'
    else if (!isValidTelefone(formData.telefone)) erros.telefone = 'Digite um telefone válido, com DDD'
    setFieldErrors(erros)
    if (Object.keys(erros).length > 0) return

    setIsSaving(true)

    try {
      const usuarioAtualizado = await updateMe({
        nomeCompleto: formData.nomeCompleto,
        email: formData.email,
        telefone: formData.telefone,
      })

      // Preserva as preferências locais (não vieram da API de update)
      const usuarioComPreferencias = { ...usuarioAtualizado, preferencias: formData.preferencias }

      setUsuario(usuarioComPreferencias)
      setFormData(usuarioComPreferencias)
      setIsEditing(false)
      setMensagem({ tipo: 'success', texto: 'Perfil atualizado com sucesso!' })
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setMensagem({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Não foi possível salvar as alterações',
      })
    } finally {
      setIsSaving(false)
      setTimeout(() => setMensagem(null), 3000)
    }
  }

  const handleCancel = () => {
    setFormData(usuario)
    setIsEditing(false)
  }

  // Formatar telefone enquanto digita
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '')
    if (value.length <= 11) {
      if (value.length <= 2) {
        value = value.replace(/(\d{0,2})/, '($1')
      } else if (value.length <= 7) {
        value = value.replace(/(\d{2})(\d{0,5})/, '($1) $2')
      } else {
        value = value.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3')
      }
    }
    setFormData(prev => (prev ? { ...prev, telefone: value } : prev))
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (erroCarregamento || !usuario || !formData) {
    return (
      <div className="p-6 bg-red-50 text-red-700 rounded-lg flex items-center gap-2">
        <AlertCircle size={20} />
        <span>{erroCarregamento || 'Não foi possível carregar seu perfil.'}</span>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Meu Perfil</h1>
        <p className="text-gray-600 mt-1">
          Gerencie suas informações pessoais e preferências
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
        {/* Coluna da Esquerda - Avatar e Informações Rápidas */}
        <div className="lg:col-span-1 space-y-6">
          {/* Card do Avatar */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 text-center">
            <div className="flex justify-center mb-4">
              <AvatarUsuario nome={usuario.nomeCompleto} tamanho="xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-800 wrap-break-word">{usuario.nomeCompleto}</h2>
            <p className="text-blue-600 font-medium mt-1">{usuario.cargo || 'Cargo não definido'}</p>

            <div className="mt-4 pt-4 border-t border-gray-100">
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-gray-500">
                <Calendar size={16} />
                <span>Membro desde {formatarData(usuario.dataCadastro)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-gray-500 mt-2">
                <Clock size={16} />
                <span>Último acesso: {formatarDataHora(usuario.ultimoAcesso)}</span>
              </div>
            </div>
          </div>

          {/* Card de Segurança */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="text-blue-600" size={20} />
              <h3 className="font-semibold text-gray-800">Segurança</h3>
            </div>
            <button
              onClick={() => setMostrarModalSenha(true)}
              className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Key size={18} className="text-gray-500" />
                <span className="text-sm text-gray-700">Alterar senha</span>
              </div>
              <Edit2 size={16} className="text-gray-400" />
            </button>
          </div>

          {/* No celular o menu não tem o botão Sair: ele fica aqui */}
          <button
            type="button"
            onClick={sair}
            className="md:hidden w-full min-h-12 flex items-center justify-center gap-2 bg-white border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
          >
            <LogOut size={18} aria-hidden="true" />
            Sair da conta
          </button>

          {/* Zona de perigo */}
          <div className="bg-white rounded-xl shadow-sm border border-red-100 p-6">
            <div className="flex items-center gap-2 mb-4">
              <Trash2 className="text-red-600" size={20} />
              <h3 className="font-semibold text-gray-800">Zona de perigo</h3>
            </div>
            <button
              onClick={() => setMostrarModalExcluir(true)}
              className="w-full flex items-center justify-between p-3 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
            >
              <span className="text-sm text-red-700 font-medium">Excluir minha conta</span>
              <Trash2 size={16} className="text-red-500" />
            </button>
          </div>
        </div>

        {/* Coluna da Direita - Formulário de Perfil */}
        <div className="lg:col-span-2 space-y-6">
          {/* Mensagem de feedback */}
          {mensagem && (
            <div className={`p-4 rounded-lg flex items-center gap-2 ${
              mensagem.tipo === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
            }`}>
              <AlertCircle size={20} />
              <span>{mensagem.texto}</span>
            </div>
          )}

          {/* Formulário de Informações Pessoais */}
          <form onSubmit={handleSubmit} noValidate className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <h3 className="text-lg font-semibold text-gray-800">Informações Pessoais</h3>
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                  <Edit2 size={18} />
                  Editar
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <X size={18} />
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <Save size={18} />
                        Salvar
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-5">
              {/* Nome Completo */}
              <div>
                <label htmlFor="perfil-nome" className="block text-sm font-medium text-gray-700 mb-2">
                  <div className="flex items-center gap-1">
                    <User size={16} />
                    <span>Nome Completo</span>
                  </div>
                </label>
                {isEditing ? (
                  <>
                    <input id="perfil-nome"
                      type="text"
                      name="nomeCompleto"
                      value={formData.nomeCompleto}
                      onChange={handleChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      required
                      aria-describedby={fieldErrors.nomeCompleto ? 'perfil-nome-erro' : undefined}
                      aria-invalid={!!fieldErrors.nomeCompleto}
                    />
                    {fieldErrors.nomeCompleto && (
                      <p id="perfil-nome-erro" className="text-xs text-red-600 mt-1">{fieldErrors.nomeCompleto}</p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-800 py-2 wrap-break-word">{usuario.nomeCompleto}</p>
                )}
              </div>

              {/* Email */}
              <div>
                <label htmlFor="perfil-email" className="block text-sm font-medium text-gray-700 mb-2">
                  <div className="flex items-center gap-1">
                    <Mail size={16} />
                    <span>E-mail</span>
                  </div>
                </label>
                {isEditing ? (
                  <>
                    <input id="perfil-email"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      required
                      aria-describedby={fieldErrors.email ? 'perfil-email-erro' : undefined}
                      aria-invalid={!!fieldErrors.email}
                    />
                    {fieldErrors.email && (
                      <p id="perfil-email-erro" className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-800 py-2 break-all">{usuario.email}</p>
                )}
              </div>

              {/* Telefone */}
              <div>
                <label htmlFor="perfil-telefone" className="block text-sm font-medium text-gray-700 mb-2">
                  <div className="flex items-center gap-1">
                    <Phone size={16} />
                    <span>Telefone</span>
                  </div>
                </label>
                {isEditing ? (
                  <>
                    <input id="perfil-telefone"
                      type="tel"
                      name="telefone"
                      value={formData.telefone}
                      onChange={handlePhoneChange}
                      placeholder="(11) 99999-9999"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      required
                      aria-describedby={fieldErrors.telefone ? 'perfil-telefone-erro' : undefined}
                      aria-invalid={!!fieldErrors.telefone}
                    />
                    {fieldErrors.telefone && (
                      <p id="perfil-telefone-erro" className="text-xs text-red-600 mt-1">{fieldErrors.telefone}</p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-800 py-2">{usuario.telefone}</p>
                )}
              </div>

              {/* Cargo (somente leitura) */}
              <div>
                <p className="block text-sm font-medium text-gray-700 mb-2">
                  Cargo
                </p>
                <p className="text-gray-800 py-2 bg-gray-50 rounded-lg px-4">
                  {usuario.cargo || 'Não definido'}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Para alterar o cargo, entre em contato com o administrador
                </p>
              </div>
            </div>
          </form>

          {/* Preferências (ainda não persiste no backend) */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Preferências</h3>

            <div className="space-y-4">
              {/* Notificações */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3 min-w-0">
                  <Bell size={20} className="text-gray-500" />
                  <div>
                    <p className="font-medium text-gray-800">Notificações</p>
                    <p className="text-sm text-gray-500">Receber alertas por e-mail</p>
                  </div>
                </div>
                <button
                  onClick={() => handlePreferenciaChange('notificacoes', !formData.preferencias?.notificacoes)}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    formData.preferencias?.notificacoes ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                    formData.preferencias?.notificacoes ? 'right-1' : 'left-1'
                  }`} />
                </button>
              </div>

              {/* Idioma */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <Globe size={20} className="text-gray-500" />
                  <div>
                    <p className="font-medium text-gray-800">Idioma</p>
                    <p className="text-sm text-gray-500">Selecione o idioma preferido</p>
                  </div>
                </div>
                <select
                  value={formData.preferencias?.idioma}
                  onChange={(e) => handlePreferenciaChange('idioma', e.target.value)}
                  className="px-3 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                >
                  <option value="pt-BR">Português (BR)</option>
                  <option value="en-US">English (US)</option>
                  <option value="es-ES">Español</option>
                </select>
              </div>

              {/* Tema */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="flex gap-1">
                    <Sun size={20} className="text-gray-500" />
                    <Moon size={20} className="text-gray-500" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800">Tema</p>
                    <p className="text-sm text-gray-500">Escolha o tema da aplicação</p>
                  </div>
                </div>
                <select
                  value={formData.preferencias?.tema}
                  onChange={(e) => handlePreferenciaChange('tema', e.target.value)}
                  className="px-3 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                >
                  <option value="light">Claro</option>
                  <option value="dark">Escuro</option>
                  <option value="system">Sistema</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AlterarSenhaModal
        isOpen={mostrarModalSenha}
        onClose={() => setMostrarModalSenha(false)}
      />
      <ExcluirContaModal
        isOpen={mostrarModalExcluir}
        onClose={() => setMostrarModalExcluir(false)}
      />
    </div>
  )
}