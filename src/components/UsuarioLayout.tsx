'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Home,
  ShoppingBag,
  Tag,
  BarChart3,
  MapPin,
  Users,
  User,
  LogOut,
  ChevronLeft
} from 'lucide-react'
import { sair } from '@/lib/Auth'
import { getMe, EVENTO_USUARIO_ATUALIZADO } from '@/services/usuarioService'
import { primeiroEUltimoNome, iniciais } from '@/lib/formatoNome'
import { Usuario } from '@/types/usuario'
import NotificacoesViewport from '@/components/NotificacoesViewport'

const CHAVE_RECOLHIDO = 'rephub:menu-recolhido'

const NAVEGACAO = [
  { nome: 'Início', href: '/home', Icone: Home },
  { nome: 'Pedidos', href: '/pedidos', Icone: ShoppingBag },
  { nome: 'Marcas', href: '/marcas', Icone: Tag },
  { nome: 'Prepostos', href: '/prepostos', Icone: Users },
  { nome: 'Viagens', href: '/viagens', Icone: MapPin },
  { nome: 'Relatórios', href: '/relatorios', Icone: BarChart3 },
]

const classeAlternar =
  'absolute top-[43px] -right-[13px] size-[26px] items-center justify-center border border-gray-200 bg-white text-gray-500 hover:text-marca hover:border-slate-400 transition-colors'

const classeOpcaoConta =
  'flex w-full min-h-12 items-center gap-3 px-4 text-[15px] font-medium text-gray-700 hover:bg-gray-100 transition-colors'

// Celular (<768px): barra no topo e navegação embaixo. Tablet: menu só com ícones, que abre por cima do
// conteúdo. Computador (≥1280px): menu aberto, que pode ser recolhido (lembrado no navegador).
export default function UsuarioLayout({ children }: { children: React.ReactNode }) {
  const [recolhido, setRecolhido] = useState(false)       // computador
  const [abertoTablet, setAbertoTablet] = useState(false) // tablet
  const [contaAberta, setContaAberta] = useState(false)   // celular: menu do avatar
  const botaoConta = useRef<HTMLButtonElement>(null)
  const [animar, setAnimar] = useState(false)             // só depois do primeiro clique: ao carregar, o menu já aparece no lugar
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const pathname = usePathname()

  // Só depois de montar, para não divergir do HTML do servidor
  useEffect(() => {
    try {
      setRecolhido(localStorage.getItem(CHAVE_RECOLHIDO) === '1')
    } catch {
      // sem acesso ao armazenamento: começa aberto
    }
  }, [])

  // Tablet e celular: fecha ao navegar para outra página
  useEffect(() => {
    setAbertoTablet(false)
    setContaAberta(false)
  }, [pathname])

  useEffect(() => {
    if (!abertoTablet) return
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbertoTablet(false) }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [abertoTablet])

  useEffect(() => {
    if (!contaAberta) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setContaAberta(false)
      botaoConta.current?.focus() // as opções somem: sem isto o foco do teclado se perderia
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [contaAberta])

  // Busca os dados reais do usuário logado (nome e iniciais no menu)
  useEffect(() => {
    getMe()
      .then(setUsuario)
      .catch(() => {
        // Falha silenciosa aqui: se o token tiver expirado, o middleware
        // já vai redirecionar pro /login na próxima navegação
      })

    const aoAtualizar = (e: Event) => setUsuario((e as CustomEvent<Usuario>).detail)
    window.addEventListener(EVENTO_USUARIO_ATUALIZADO, aoAtualizar)
    return () => window.removeEventListener(EVENTO_USUARIO_ATUALIZADO, aoAtualizar)
  }, [])

  function alternarTablet() {
    setAnimar(true)
    setAbertoTablet(!abertoTablet)
  }

  function alternarRecolhido() {
    const novo = !recolhido
    setAnimar(true)
    setRecolhido(novo)
    try {
      localStorage.setItem(CHAVE_RECOLHIDO, novo ? '1' : '0')
    } catch {
      // sem acesso ao armazenamento: vale só enquanto a página estiver aberta
    }
  }

  // Classes de cada parte do menu nos dois estados; tablet e computador abrem e fecham separados
  const porEstado = (tabletAberto: string, tabletFechado: string, pcAberto: string, pcFechado: string) =>
    `${abertoTablet ? tabletAberto : tabletFechado} ${recolhido ? pcFechado : pcAberto}`
  const animacao = animar ? 'motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-in-out' : ''
  // Recolhido, o texto só fica transparente: continua disponível para leitores de tela
  const seAberto = `${animacao} ${porEstado('md:opacity-100', 'md:opacity-0', 'xl:opacity-100', 'xl:opacity-0')}`
  const seFechado = `${animacao} ${porEstado('md:opacity-0', 'md:opacity-100', 'xl:opacity-0', 'xl:opacity-100')}`
  const seta = `${animacao} ${porEstado('md:rotate-0', 'md:rotate-180', 'xl:rotate-0', 'xl:rotate-180')}`

  const nome = usuario ? primeiroEUltimoNome(usuario.nomeCompleto) : ''
  const rotuloPerfil = nome ? `${nome}, ver perfil` : 'Ver perfil'
  const avatar = (tamanho: string) => (
    <span aria-hidden="true" className={`${tamanho} shrink-0 rounded-full bg-[#3b74e8] text-white text-[13px] font-bold flex items-center justify-center`}>
      {usuario ? iniciais(usuario.nomeCompleto) : ''}
    </span>
  )
  // Subrotas (ex.: /prepostos/123) também mantêm o item ativo
  const ativo = (href: string) => pathname === href || pathname.startsWith(href + '/')

  return (
    <>
      <NotificacoesViewport />

      {/* Tablet: clicar fora fecha o menu */}
      {abertoTablet && (
        <div aria-hidden="true" className="hidden md:block xl:hidden fixed inset-0 z-20" onClick={() => setAbertoTablet(false)} />
      )}

      <aside
        className={`hidden md:flex fixed inset-y-0 left-0 z-30 flex-col bg-titulo px-4 pt-10 pb-6
          ${porEstado('md:w-60 md:shadow-[12px_0_24px_rgba(15,31,69,0.2)]', 'md:w-20', 'xl:w-60', 'xl:w-20')} xl:shadow-none ${animacao}`}
      >
        <button
          type="button"
          onClick={alternarTablet}
          aria-expanded={abertoTablet}
          aria-label={abertoTablet ? 'Fechar menu' : 'Abrir menu'}
          title={abertoTablet ? 'Fechar menu' : 'Abrir menu'}
          className={`${classeAlternar} flex xl:hidden`}
        >
          <ChevronLeft size={14} strokeWidth={2.5} aria-hidden="true" className={seta} />
        </button>
        <button
          type="button"
          onClick={alternarRecolhido}
          aria-expanded={!recolhido}
          aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
          title={recolhido ? 'Expandir menu' : 'Recolher menu'}
          className={`${classeAlternar} hidden xl:flex`}
        >
          <ChevronLeft size={14} strokeWidth={2.5} aria-hidden="true" className={seta} />
        </button>

        <div className="relative h-[34px] shrink-0 overflow-hidden">
          <img src="/logo/rephub-logo-branco.svg" alt="RepHub" className={`absolute top-1 left-3.5 h-[26px] w-auto max-w-none ${seAberto}`} />
          <img src="/logo/rephub-simbolo-branco.svg" alt="" className={`absolute top-0 left-[7px] size-[34px] ${seFechado}`} />
        </div>

        <nav aria-label="Principal" className={`[--foco:var(--color-azul-medio)] mt-6 flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col gap-1 border-t
            ${animacao} ${porEstado('md:border-transparent md:pt-[7px]', 'md:border-[#22356a] md:pt-4', 'xl:border-transparent xl:pt-[7px]', 'xl:border-[#22356a] xl:pt-4')}`}
        >
          <p className={`shrink-0 overflow-hidden px-3.5 text-xs font-bold uppercase tracking-[0.12em] text-[#8fa6d6]
            ${seAberto} ${porEstado('md:h-4 md:mb-3', 'md:h-0 md:mb-0', 'xl:h-4 xl:mb-3', 'xl:h-0 xl:mb-0')}`}>Menu</p>
          {NAVEGACAO.map(({ nome, href, Icone }) => (
            <Link
              key={href}
              href={href}
              title={nome}
              aria-current={ativo(href) ? 'page' : undefined}
              className={`relative shrink-0 flex items-center gap-3 min-h-[46px] px-3.5 overflow-hidden whitespace-nowrap text-[15px] -outline-offset-3! transition-colors ${
                ativo(href) ? 'bg-acao text-white font-bold outline-white' : 'text-azul-claro font-medium hover:bg-[#1a2d5e] hover:text-white'
              }`}
            >
              <Icone size={20} aria-hidden="true" className="shrink-0" />
              <span className={seAberto}>{nome}</span>
            </Link>
          ))}
        </nav>

        <div className="[--foco:var(--color-azul-medio)] shrink-0 mt-4 pt-4 border-t border-[#22356a] flex flex-col gap-1">
          <Link
            href="/perfil"
            aria-label={rotuloPerfil}
            title={rotuloPerfil}
            className={`relative flex items-center gap-3 py-2.5 overflow-hidden whitespace-nowrap text-white hover:bg-[#1a2d5e] transition-colors
              ${animacao} ${porEstado('md:px-3.5', 'md:px-1.5', 'xl:px-3.5', 'xl:px-1.5')}`}
          >
            {avatar('size-9')}
            <span className={`flex-1 min-w-0 leading-[18px] ${seAberto}`}>
              <span className="block truncate text-sm font-semibold">{nome}</span>
              <span className="block text-[13px] text-[#8fa6d6]">Ver perfil</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={sair}
            title="Sair"
            className={`relative flex items-center gap-3 min-h-11 px-3.5 overflow-hidden whitespace-nowrap text-sm font-medium text-azul-claro hover:bg-[#1a2d5e] hover:text-white transition-colors`}
          >
            <LogOut size={20} aria-hidden="true" className="shrink-0" />
            <span className={seAberto}>Sair</span>
          </button>
        </div>
      </aside>

      <header className="md:hidden sticky top-0 z-20 flex items-center justify-between py-2.5 pl-4 pr-3 bg-titulo">
        <img src="/logo/rephub-logo-branco.svg" alt="RepHub" className="h-[22px] w-auto" />
        {/* Tocar fora fecha o menu da conta */}
        {contaAberta && <div aria-hidden="true" className="fixed inset-0" onClick={() => setContaAberta(false)} />}
        <div className="relative">
          <button
            ref={botaoConta}
            type="button"
            onClick={() => setContaAberta(!contaAberta)}
            aria-expanded={contaAberta}
            aria-label={nome ? `${nome}, menu da conta` : 'Menu da conta'}
            className={`[--foco:var(--color-azul-medio)] size-11 flex items-center justify-center hover:bg-[#1a2d5e] transition-colors ${contaAberta ? 'bg-[#1a2d5e]' : ''}`}
          >
            {avatar('size-[34px]')}
          </button>
          {/* Fechado, fica invisível em vez de sair da página: assim o fechamento também é animado */}
          <div
            className={`absolute right-0 top-full mt-2.5 w-56 origin-top-right border border-gray-200 bg-white shadow-[0_12px_24px_rgba(15,31,69,0.2)]
              motion-safe:transition-[opacity,translate,scale,visibility] ${contaAberta
                ? 'duration-[180ms] ease-[cubic-bezier(.2,.7,.2,1)]'
                : 'invisible -translate-y-2 scale-95 opacity-0 duration-[130ms] ease-in'}`}
          >
            {nome && <p className="truncate border-b border-gray-200 px-4 py-3 text-sm font-bold text-titulo">{nome}</p>}
            <Link href="/perfil" onClick={() => setContaAberta(false)} className={classeOpcaoConta}>
              <User size={18} aria-hidden="true" />
              Ver perfil
            </Link>
            <button type="button" onClick={sair} className={classeOpcaoConta}>
              <LogOut size={18} aria-hidden="true" />
              Sair da conta
            </button>
          </div>
        </div>
      </header>

      {/* No celular, o espaço embaixo soma a altura da navegação fixa (69px) */}
      <main
        className={`min-h-screen min-w-0 overflow-x-clip text-gray-800 bg-fundo bg-[url(/logo/rephub-marca-dagua.svg)] bg-no-repeat
          bg-size-[780px_780px] bg-position-[right_-180px_top_-140px]
          px-4 pt-6 pb-[calc(109px+env(safe-area-inset-bottom))] md:ml-20 md:px-7 md:pt-8 md:pb-14 xl:px-10 xl:pt-10 xl:pb-16 ${recolhido ? '' : 'xl:ml-60'} ${animacao}`}
      >
        <div className="max-w-[1180px] mx-auto">{children}</div>
      </main>

      <nav
        aria-label="Principal"
        className="[--foco:var(--color-azul-medio)] md:hidden fixed inset-x-0 bottom-0 z-20 flex gap-0.5 px-1 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] bg-titulo border-t border-[#22356a]"
      >
        {NAVEGACAO.map(({ nome, href, Icone }) => (
          <Link
            key={href}
            href={href}
            aria-current={ativo(href) ? 'page' : undefined}
            className={`flex-1 min-w-0 min-h-14 flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
              ativo(href) ? 'bg-acao text-white font-bold' : 'text-azul-claro font-medium hover:bg-[#1a2d5e] hover:text-white'
            }`}
          >
            <Icone size={20} aria-hidden="true" />
            {nome}
          </Link>
        ))}
      </nav>
    </>
  )
}
