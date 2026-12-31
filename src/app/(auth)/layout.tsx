import Link from 'next/link'
import ColagemAcesso from '@/components/ColagemAcesso'

// Até o tablet em pé, a colagem fica atrás do card; a partir do tablet deitado, ao lado
export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-titulo text-gray-800 lg:flex-row lg:bg-fundo">
      <div className="[--foco:var(--color-azul-medio)] absolute inset-0 bg-titulo lg:sticky lg:top-0 lg:h-screen lg:w-1/2 lg:shrink-0">
        <ColagemAcesso />
        <Link href="/" className="absolute top-[22px] left-5 z-[5] md:top-10 md:left-[clamp(24px,4vw,56px)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/rephub-logo-branco.svg" alt="RepHub: voltar à página inicial" className="h-6 w-auto md:h-[30px]" />
        </Link>
      </div>

      <main className="pointer-events-none relative z-[4] flex flex-1 items-center justify-center px-4 pt-[72px] pb-6 md:px-6 md:pt-[120px] md:pb-12 lg:min-w-0 lg:bg-[url(/logo/rephub-marca-dagua.svg)] lg:bg-[length:780px_780px] lg:bg-[position:right_-180px_top_-140px] lg:bg-no-repeat lg:pt-12">
        <div className="pointer-events-auto flex w-full flex-col gap-5 bg-white px-5 pt-[26px] pb-[22px] shadow-[0_30px_80px_rgba(2,6,20,.6),0_6px_18px_rgba(2,6,20,.3)] md:max-w-[460px] md:gap-7 md:p-11 lg:max-w-[440px] lg:gap-8 lg:border lg:border-gray-200 lg:p-[clamp(28px,4vw,44px)] lg:shadow-none">
          {children}
        </div>
      </main>
    </div>
  )
}
