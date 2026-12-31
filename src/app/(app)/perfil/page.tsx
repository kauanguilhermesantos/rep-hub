'use client'

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Calendar, Clock, Lock, LogOut, Pencil, Trash2 } from 'lucide-react'
import AlterarSenhaModal from '@/components/AlterarSenhaModal'
import CabecalhoPagina from '@/components/CabecalhoPagina'
import DadosPessoaisForm from '@/components/DadosPessoaisForm'
import ErroCarregamento from '@/components/ErroCarregamento'
import { Bloco, Carregando } from '@/components/Esqueleto'
import ExcluirContaModal from '@/components/ExcluirContaModal'
import TituloSecao from '@/components/TituloSecao'
import { sair } from '@/lib/Auth'
import { formatarData, formatarDataHora } from '@/lib/formatoHora'
import { iniciais } from '@/lib/formatoNome'
import { exibirTelefone } from '@/lib/validation'
import { getMe } from '@/services/usuarioService'
import { Usuario } from '@/types/usuario'

const CARTAO = 'cascata min-w-0 border border-gray-200 bg-white'
const BOTAO = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 border border-gray-300 bg-white px-5 text-[15px] font-semibold text-gray-700 transition-colors hover:bg-gray-100'

export default function PerfilPage() {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState(false)
  const [modal, setModal] = useState<'senha' | 'excluir' | null>(null)
  const botaoEditar = useRef<HTMLButtonElement>(null)
  const estavaEditando = useRef(false)

  const carregar = useCallback(() => {
    setErro('')
    getMe().then(setUsuario).catch(() => setErro('Não foi possível carregar seus dados.'))
  }, [])
  useEffect(carregar, [carregar])

  // O formulário some ao salvar ou cancelar: sem isto o foco do teclado se perderia
  useEffect(() => {
    if (estavaEditando.current && !editando) botaoEditar.current?.focus()
    estavaEditando.current = editando
  }, [editando])

  const [data, hora] = formatarDataHora(usuario?.ultimoAcesso).split(' ')

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoPagina titulo="Perfil" subtitulo="Seus dados e o acesso à sua conta." />

      {erro ? (
        <ErroCarregamento mensagem={erro} recarregar={carregar} />
      ) : !usuario ? (
        <EsqueletoPerfil />
      ) : (
        <>
          <section aria-label="Resumo da conta" className={`${CARTAO} flex flex-wrap`}>
            <div className="flex min-w-0 flex-[1_1_380px] items-center gap-4 bg-marca px-4 py-5 md:gap-6 md:p-7">
              <span aria-hidden="true" className="flex size-[60px] shrink-0 items-center justify-center rounded-full bg-[#3b74e8] text-[21px] font-extrabold text-white md:size-[76px] md:text-[26px]">
                {iniciais(usuario.nomeCompleto)}
              </span>
              <p className="min-w-0 text-[26px] leading-[30px] font-extrabold tracking-[-0.03em] text-white wrap-anywhere md:text-[32px] md:leading-[38px]">{usuario.nomeCompleto}</p>
            </div>
            <dl className="flex min-w-0 flex-[1_1_340px] divide-x divide-gray-200">
              <Marco icone={<Calendar size={16} />} rotulo="Membro desde">{formatarData(usuario.dataCadastro)}</Marco>
              <Marco icone={<Clock size={16} />} rotulo="Último acesso">
                {data}
                {hora && <span className="text-sm font-medium tracking-normal text-gray-500">às {hora}</span>}
              </Marco>
            </dl>
          </section>

          <div className="flex flex-wrap items-start gap-6">
            <section aria-labelledby="t-dados" className={`${CARTAO} flex-[2_1_560px]`} style={{ animationDelay: '90ms' }}>
              <div className="flex items-end justify-between gap-4 px-4 py-5 md:px-8 md:pt-7 md:pb-6">
                <TituloSecao rotulo="Sua conta" titulo="Dados pessoais" id="t-dados" />
                {!editando && (
                  <button ref={botaoEditar} type="button" onClick={() => setEditando(true)} aria-label="Editar dados pessoais" className={BOTAO}>
                    <Pencil size={18} aria-hidden="true" />
                    Editar
                  </button>
                )}
              </div>
              {editando ? (
                <DadosPessoaisForm
                  usuario={usuario}
                  onSalvo={(novo) => { setUsuario(novo); setEditando(false) }}
                  onCancelar={() => setEditando(false)}
                />
              ) : (
                <dl>
                  <Dado rotulo="Nome completo">{usuario.nomeCompleto}</Dado>
                  <Dado rotulo="E-mail">
                    {usuario.email}
                    <span className="block text-[13px] leading-5 font-normal text-gray-500">É com ele que você entra no RepHub.</span>
                  </Dado>
                  <Dado rotulo="Telefone">{exibirTelefone(usuario.telefone ?? '') || '—'}</Dado>
                </dl>
              )}
            </section>

            <div className="flex min-w-0 flex-[1_1_300px] flex-wrap gap-6">
              <section aria-labelledby="t-senha" className={`${CARTAO} flex flex-[1_1_280px] flex-col gap-4 px-4 py-5 md:px-6 md:py-7`} style={{ animationDelay: '180ms' }}>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-acao">
                  <span aria-hidden="true" className="size-2 shrink-0 bg-acao" />
                  Segurança
                </p>
                <div className="flex flex-1 flex-col gap-1.5">
                  <h2 id="t-senha" className="text-xl font-bold tracking-[-0.01em] text-titulo">Senha de acesso</h2>
                  <p className="text-sm leading-[21px] text-gray-500">Para trocar, você vai precisar da senha atual.</p>
                </div>
                <button type="button" aria-haspopup="dialog" onClick={() => setModal('senha')} className={BOTAO}>
                  <Lock size={18} aria-hidden="true" />
                  Alterar senha
                </button>
              </section>

              {/* No celular não há menu lateral: além do menu do avatar, dá para sair por aqui */}
              <button type="button" onClick={sair} className={`${BOTAO} w-full md:hidden`}>
                <LogOut size={18} aria-hidden="true" />
                Sair da conta
              </button>

              <section aria-labelledby="t-excluir" className={`${CARTAO} flex flex-[1_1_280px] flex-col gap-3 px-4 py-5 md:p-6`} style={{ animationDelay: '270ms' }}>
                <div className="flex flex-1 flex-col gap-1.5">
                  <h2 id="t-excluir" className="text-base font-bold text-gray-800">Excluir conta</h2>
                  <p className="text-sm leading-[21px] text-gray-500">Apaga todos os seus dados, como pedidos, marcas e viagens. Não dá para desfazer.</p>
                </div>
                <button type="button" aria-haspopup="dialog" onClick={() => setModal('excluir')} className="-ml-2.5 inline-flex min-h-11 items-center gap-2 self-start px-2.5 text-sm font-semibold text-perigo transition-colors hover:bg-red-50">
                  <Trash2 size={18} aria-hidden="true" />
                  Excluir minha conta
                </button>
              </section>
            </div>
          </div>
        </>
      )}

      {modal === 'senha' && <AlterarSenhaModal onClose={() => setModal(null)} />}
      {modal === 'excluir' && <ExcluirContaModal onClose={() => setModal(null)} />}
    </div>
  )
}

function Marco({ icone, rotulo, children }: { icone: ReactNode; rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4 md:justify-center md:p-6">
      <dt className="flex items-center gap-2 text-sm font-medium text-gray-500">
        <span aria-hidden="true" className="text-acao">{icone}</span>
        {rotulo}
      </dt>
      <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-lg leading-7 font-extrabold tracking-[-0.02em] text-titulo tabular-nums md:text-[22px]">{children}</dd>
    </div>
  )
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-gray-100 px-4 py-3.5 md:flex-row md:items-baseline md:gap-6 md:px-8 md:py-5">
      <dt className="shrink-0 text-sm text-gray-500 md:w-[140px]">{rotulo}</dt>
      <dd className="min-w-0 text-base font-semibold text-gray-800 wrap-anywhere">{children}</dd>
    </div>
  )
}

function EsqueletoPerfil() {
  return (
    <Carregando rotulo="Carregando perfil">
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap border border-gray-200 bg-white">
          <div className="flex min-w-0 flex-[1_1_380px] items-center gap-4 bg-marca px-4 py-5 md:gap-6 md:p-7">
            <Bloco className="size-[60px] shrink-0 rounded-full bg-white/25! md:size-[76px]" />
            <Bloco className="h-8 w-48 bg-white/25!" />
          </div>
          <div className="flex min-w-0 flex-[1_1_340px] divide-x divide-gray-200">
            {[0, 1].map((i) => (
              <div key={i} className="flex flex-1 flex-col justify-center gap-2.5 p-4 md:p-6">
                <Bloco className="h-5 w-24" />
                <Bloco className="h-7 w-28" />
              </div>
            ))}
          </div>
        </div>
        <div className="border border-gray-200 bg-white">
          <div className="flex flex-col gap-3 px-4 py-5 md:px-8 md:py-7">
            <Bloco className="h-4 w-24" />
            <Bloco className="h-8 w-52" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-6 border-t border-gray-100 px-4 py-5 md:px-8">
              <Bloco className="h-6 w-28" />
              <Bloco className="h-6 w-40" />
            </div>
          ))}
        </div>
      </div>
    </Carregando>
  )
}
