import { ReactNode } from 'react'

// O leitor de tela ouve só o rótulo; os blocos são decorativos
export function Carregando({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{rotulo}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}

export function Bloco({ className = '' }: { className?: string }) {
  return <span className={`block bg-gray-200 motion-safe:animate-pulse ${className}`} />
}

const vezes = (n: number) => Array.from({ length: n }, (_, i) => i)

export function EsqueletoFaixa({ itens }: { itens: number }) {
  return (
    <div className="flex flex-wrap border border-gray-200 bg-white">
      <div className="flex flex-[1_1_300px] flex-col justify-between gap-3 bg-marca px-6 py-[22px]">
        <Bloco className="h-4 w-36 bg-white/25!" />
        <Bloco className="h-9 w-48 bg-white/25!" />
        <Bloco className="mt-2.5 h-5 w-40 bg-white/25!" />
      </div>
      <div className="flex min-w-0 flex-[2.4_1_600px] flex-wrap gap-px bg-gray-200">
        {vezes(itens).map((i) => (
          <div key={i} className="flex flex-[1_1_140px] flex-col justify-between gap-3 bg-white px-5 py-[22px]">
            <Bloco className="h-5 w-20" />
            <Bloco className="h-[30px] w-24" />
            <Bloco className="mt-2.5 h-5 w-28 max-w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function EsqueletoLista({ visualizacao, linhas }: { visualizacao: 'cards' | 'lista'; linhas: number }) {
  if (visualizacao === 'cards') {
    return (
      <ul className="grid gap-4 md:grid-cols-2">
        {vezes(linhas).map((i) => (
          <li key={i} className="flex flex-col gap-4 border border-gray-200 bg-white p-5">
            <Bloco className="h-5 w-3/5" />
            <Bloco className="h-4 w-2/5" />
            <Bloco className="h-14" />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="divide-y divide-gray-200 border-y border-gray-200 bg-white">
      {vezes(linhas).map((i) => (
        <li key={i} className="flex h-16 items-center gap-6 px-4 md:px-8">
          <Bloco className="h-4 flex-2" />
          <Bloco className="hidden h-4 flex-1 md:block" />
          <Bloco className="hidden h-4 flex-1 md:block" />
          <Bloco className="h-4 w-24" />
        </li>
      ))}
    </ul>
  )
}

export function EsqueletoGrafico({ altura }: { altura: number }) {
  return (
    <div className="flex items-end gap-3 border-b border-gray-300" style={{ height: altura }}>
      {['h-2/5', 'h-3/5', 'h-1/2', 'h-4/5', 'h-3/5', 'h-full'].map((h, i) => <Bloco key={i} className={`flex-1 ${h}`} />)}
    </div>
  )
}
