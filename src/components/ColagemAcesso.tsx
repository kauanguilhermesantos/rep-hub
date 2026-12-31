import { ReactNode } from 'react'
import { ArrowUpRight, ChartNoAxesColumn, MapPin, ShoppingBag, Tag } from 'lucide-react'

// Ilustração das telas de acesso: todos os nomes e valores são fictícios

type Nivel = 1 | 2 | 3

// 1 = ao fundo, 3 = mais perto de quem vê
const PROFUNDIDADE: Record<Nivel, string> = {
  1: 'z-[1] scale-[.86] opacity-[.78] shadow-[0_14px_28px_rgba(2,6,20,.35)]',
  2: 'z-[2] shadow-[0_28px_56px_rgba(2,6,20,.45),0_4px_12px_rgba(2,6,20,.25)]',
  3: 'z-[3] scale-[1.14] shadow-[0_50px_90px_rgba(2,6,20,.6),0_10px_24px_rgba(2,6,20,.35)]',
}

const Numero = ({ children, cor = 'text-titulo' }: { children: ReactNode; cor?: string }) => (
  <p className={`text-[38px] leading-[42px] font-extrabold tracking-[-0.03em] ${cor}`}>{children}</p>
)

const Valor = ({ children, cor = 'text-titulo' }: { children: ReactNode; cor?: string }) => (
  <p className={`text-[32px] leading-9 font-extrabold tracking-[-0.03em] ${cor}`}>{children}</p>
)

const Variacao = ({ children, azul }: { children: ReactNode; azul?: boolean }) => (
  <p className={`flex items-center gap-2 text-[13px] ${azul ? 'text-azul-claro' : 'text-gray-500'}`}>
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 font-bold ${azul ? 'bg-[#2f54a8] text-white' : 'bg-selo text-marca'}`}>
      <ArrowUpRight size={12} strokeWidth={2.8} />{children}
    </span>
    vs. outubro
  </p>
)

const CARDS: Record<string, { rotulo: string; azul?: boolean; corpo: ReactNode }> = {
  comparativo: {
    rotulo: 'Comparativo',
    corpo: (
      <div className="flex h-[90px] items-end justify-between border-b border-gray-300">
        {[[81, 67], [72, 78], [100, 65], [90, 73], [56, 43]].map(([atual, anterior]) => (
          <div key={atual} className="flex h-full items-end gap-1">
            <span className="w-3.5 bg-acao" style={{ height: `${atual}%` }} />
            <span className="w-3.5 bg-slate-300" style={{ height: `${anterior}%` }} />
          </div>
        ))}
      </div>
    ),
  },
  pares: { rotulo: 'Pares vendidos', corpo: <><Numero>1.240</Numero><Variacao>18%</Variacao></> },
  recentes: {
    rotulo: 'Pedidos recentes',
    corpo: (
      <div>
        {[['Calçados Bela Vista', '120 pares', 'R$ 6.480'], ['Sapataria Central', '64 pares', 'R$ 3.200'], ['Loja Pé Leve', '38 pares', 'R$ 2.090']].map(([loja, pares, valor]) => (
          <div key={loja} className="flex justify-between gap-2.5 border-b border-gray-100 py-2.5 text-sm font-semibold text-gray-800">
            <div>
              <p>{loja}</p>
              <p className="mt-0.5 text-xs font-normal text-gray-500">{pares}</p>
            </div>
            <p>{valor}</p>
          </div>
        ))}
      </div>
    ),
  },
  comissao: { rotulo: 'Comissão do mês', corpo: <><Numero cor="text-marca">R$ 3.865,60</Numero><Variacao>23%</Variacao></> },
  meta: {
    rotulo: 'Meta do mês',
    corpo: (
      <>
        <Numero>72%</Numero>
        <div className="bg-gray-100"><div className="h-2.5 w-[72%] bg-acao" /></div>
        <p className="text-[13px] text-gray-500">R$ 48.320 de R$ 67.000</p>
      </>
    ),
  },
  despesas: {
    rotulo: 'Despesas da viagem',
    corpo: (
      <>
        <Valor>R$ 1.280,00</Valor>
        <div className="flex flex-col gap-1.5 text-[13px] text-gray-600">
          {[['Combustível', 'R$ 640,00'], ['Hospedagem', 'R$ 420,00'], ['Alimentação', 'R$ 220,00']].map(([nome, valor]) => (
            <div key={nome} className="flex justify-between"><span>{nome}</span><span className="font-semibold text-gray-800">{valor}</span></div>
          ))}
        </div>
      </>
    ),
  },
  ticket: { rotulo: 'Ticket médio', corpo: <><Numero>R$ 1.306</Numero><p className="text-[13px] text-gray-500">por pedido em novembro</p></> },
  historico: {
    rotulo: 'Histórico de vendas',
    corpo: (
      <>
        <svg viewBox="0 0 240 90" className="block h-[90px] w-full">
          <polygon points="0,90 24,84 48,78 72,72 96,63 120,56 144,45 168,36 192,24 216,14 240,3 240,90" fill="#2563eb" fillOpacity="0.1" />
          <polyline points="0,90 24,84 48,78 72,72 96,63 120,56 144,45 168,36 192,24 216,14 240,3" fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" />
        </svg>
        <div className="flex justify-between text-xs text-gray-500"><span>01 nov</span><span>15 nov</span><span>30 nov</span></div>
      </>
    ),
  },
  viagem: {
    rotulo: 'Viagem em andamento',
    corpo: <><p className="text-xl font-bold text-titulo">Sul de Minas</p><p className="text-[13px] text-gray-500">12 clientes visitados · 4 dias</p></>,
  },
  marcas: {
    rotulo: 'Vendas por marca',
    corpo: (
      <div className="flex flex-col gap-2.5">
        {[['Passo Firme', 100], ['Vento Sul', 71], ['Trilha', 43], ['Aurora', 29]].map(([nome, parte]) => (
          <div key={nome} className="flex items-center gap-2.5">
            <span className="w-[84px] shrink-0 text-[13px] text-gray-600">{nome}</span>
            <span className="flex-1 bg-gray-100"><span className={`block h-2.5 ${nome === 'Aurora' ? 'bg-slate-400' : 'bg-acao'}`} style={{ width: `${parte}%` }} /></span>
          </div>
        ))}
      </div>
    ),
  },
  pedidos: { rotulo: 'Pedidos no mês', corpo: <><Numero>37</Numero><Variacao>+6</Variacao></> },
  clientes: {
    rotulo: 'Clientes atendidos',
    corpo: (
      <>
        <Numero>28</Numero>
        <div className="flex pl-2">
          {[['CB', 'bg-marca'], ['SC', 'bg-acao'], ['PL', 'bg-[#3b74e8]'], ['+25', 'bg-slate-400']].map(([sigla, fundo]) => (
            <span key={sigla} className={`-ml-2 flex size-8 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold text-white ${fundo}`}>{sigla}</span>
          ))}
        </div>
      </>
    ),
  },
  ativas: {
    rotulo: 'Marcas ativas',
    corpo: (
      <>
        <Numero>5</Numero>
        <div className="flex flex-wrap gap-1.5">
          {['Passo Firme', 'Vento Sul', 'Trilha', 'Aurora'].map((nome) => <span key={nome} className="bg-[#eef3ff] px-2.5 py-1 text-xs font-semibold text-marca">{nome}</span>)}
        </div>
      </>
    ),
  },
  vendas: { rotulo: 'Valor em vendas', azul: true, corpo: <><Valor cor="text-white">R$ 48.320,00</Valor><Variacao azul>23%</Variacao></> },
  lucro: {
    rotulo: 'Lucro da viagem',
    azul: true,
    corpo: <><Valor cor="text-white">R$ 2.140,00</Valor><p className="text-[13px] text-azul-claro">Sul de Minas · comissão menos despesas</p></>,
  },
}

// Quadrados só com ícone, entre os cards
const ICONES: Record<string, { classe: string; icone: ReactNode }> = {
  mapa: { classe: 'size-[130px] bg-white text-acao', icone: <MapPin size={55} strokeWidth={1.8} /> },
  // eslint-disable-next-line @next/next/no-img-element
  simbolo: { classe: 'size-[190px] bg-white', icone: <img src="/logo/rephub-simbolo-azul.svg" alt="" className="size-[103px]" /> },
  sacola: { classe: 'size-[120px] bg-acao text-white', icone: <ShoppingBag size={50} strokeWidth={1.8} /> },
  grafico: { classe: 'size-[130px] bg-white text-acao', icone: <ChartNoAxesColumn size={55} strokeWidth={1.8} /> },
  etiqueta: { classe: 'size-[110px] bg-white text-marca', icone: <Tag size={46} strokeWidth={1.8} /> },
}

const COLUNAS: { sobe: number; cards: [string, Nivel][] }[] = [
  { sobe: 60, cards: [['comparativo', 1], ['pares', 2], ['mapa', 3], ['recentes', 1], ['comissao', 2], ['meta', 1], ['despesas', 2], ['ticket', 1]] },
  { sobe: 210, cards: [['historico', 2], ['viagem', 1], ['comissao', 3], ['marcas', 2], ['pedidos', 1], ['clientes', 3], ['ativas', 1], ['meta', 2]] },
  { sobe: 120, cards: [['pedidos', 1], ['marcas', 2], ['simbolo', 3], ['vendas', 2], ['comparativo', 1], ['ticket', 2], ['lucro', 3], ['clientes', 1]] },
  { sobe: 250, cards: [['recentes', 2], ['sacola', 1], ['historico', 3], ['pares', 1], ['viagem', 2], ['ativas', 1], ['meta', 2], ['despesas', 1]] },
  { sobe: 90, cards: [['comissao', 1], ['comparativo', 2], ['pedidos', 1], ['grafico', 3], ['marcas', 1], ['etiqueta', 2], ['despesas', 2], ['clientes', 1], ['lucro', 2]] },
]

function Peca({ id, nivel }: { id: string; nivel: Nivel }) {
  const icone = ICONES[id]
  if (icone) return <div className={`relative flex shrink-0 items-center justify-center self-center ${PROFUNDIDADE[nivel]} ${icone.classe}`}>{icone.icone}</div>

  const { rotulo, azul, corpo } = CARDS[id]
  return (
    <div className={`relative flex w-[300px] shrink-0 flex-col gap-3.5 px-7 py-[26px] ${PROFUNDIDADE[nivel]} ${azul ? 'bg-marca' : 'bg-white'}`}>
      <p className={`flex items-center gap-2 text-xs font-bold tracking-[0.12em] uppercase ${azul ? 'text-azul-claro' : 'text-gray-600'}`}>
        <span className={`size-2 ${azul ? 'bg-white' : 'bg-acao'}`} />{rotulo}
      </p>
      {corpo}
    </div>
  )
}

export default function ColagemAcesso() {
  return (
    <div aria-hidden="true" inert data-testid="colagem" className="absolute inset-0 overflow-hidden select-none [--escala:.8] md:[--escala:1.15] xl:[--escala:1.3]">
      <div
        className="absolute top-1/2 left-1/2 flex items-start gap-10"
        style={{ transform: 'translate(-50%, -50%) perspective(1600px) rotateX(24deg) rotateY(26deg) rotateZ(-18deg) scale(var(--escala))' }}
      >
        {COLUNAS.map(({ sobe, cards }) => (
          <div key={sobe} className="flex flex-col gap-9" style={{ transform: `translateY(-${sobe}px)` }}>
            {cards.map(([id, nivel]) => <Peca key={id} id={id} nivel={nivel} />)}
          </div>
        ))}
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(160deg,var(--color-titulo)_0%,rgba(15,31,69,.85)_12%,rgba(15,31,69,0)_30%)]" />
    </div>
  )
}
