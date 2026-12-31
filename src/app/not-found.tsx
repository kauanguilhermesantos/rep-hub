import Link from 'next/link'
import { ArrowRight, ChartNoAxesColumn, House, MapPin, ShoppingBag, Tag } from 'lucide-react'
import estilos from './not-found.module.css'

type Parada = { nome: string; x: number; y: number; textoX: number; textoY: number; centro?: boolean }
type DadosMapa = {
  id: string
  classe: string
  largura: number
  altura: number
  rio: string
  ruas: string
  rota: string
  paradas: Parada[]
  fim: { left: number; top: number }
}

// Ilustração: um mapa para o tablet deitado e outro para o tablet em pé; o CSS mostra um de cada vez
const MAPAS: DadosMapa[] = [
  {
    id: 'mapa-largo',
    classe: estilos.largo,
    largura: 800,
    altura: 640,
    rio: 'M-20 150 C160 210 260 60 420 110 S640 380 820 330',
    ruas: 'M0 250H800M0 560H800M310 0V640M540 0V640M0 90L800 20M120 0L60 640M690 0L760 640',
    rota: 'M70 520 C150 440 120 330 230 330 S330 470 430 430 S470 230 570 230 S640 200 660 170',
    paradas: [
      { nome: 'Santa Inês', x: 70, y: 520, textoX: 96, textoY: 556 },
      { nome: 'Bacabal', x: 230, y: 330, textoX: 230, textoY: 296, centro: true },
      { nome: 'Caxias', x: 430, y: 430, textoX: 430, textoY: 478, centro: true },
    ],
    fim: { left: 660, top: 170 },
  },
  {
    id: 'mapa-alto',
    classe: estilos.alto,
    largura: 448,
    altura: 720,
    rio: 'M-20 100 C80 160 160 40 260 90 S360 330 470 300',
    ruas: 'M0 240H448M0 370H448M0 520H448M240 0V720M390 0L420 720M0 80L448 40',
    rota: 'M60 420 C60 330 150 360 160 290 S90 190 180 170 S290 260 330 200 S340 150 345 130',
    paradas: [
      { nome: 'Santa Inês', x: 60, y: 420, textoX: 88, textoY: 426 },
      { nome: 'Bacabal', x: 160, y: 290, textoX: 188, textoY: 298 },
      { nome: 'Caxias', x: 180, y: 170, textoX: 170, textoY: 142, centro: true },
    ],
    fim: { left: 345, top: 130 },
  },
]

const ESTRADA = `M0 50${'c18.2 -61 31.8 -61 50 0c18.2 61 31.8 61 50 0'.repeat(7)}`

function Mapa({ id, classe, largura, altura, rio, ruas, rota, paradas, fim }: DadosMapa) {
  return (
    <div className={`${estilos.mapa} ${classe}`} style={{ width: largura, height: altura }}>
      <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`}>
        <path d={rio} fill="none" stroke="#d6e4ff" strokeWidth="44" />
        <path d={ruas} fill="none" stroke="#fff" strokeWidth="12" />
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={largura} height={altura}>
          <path className={estilos.revela} d={rota} pathLength="1" fill="none" stroke="#fff" strokeWidth="24" />
        </mask>
        <path d={rota} className={estilos.pontos} stroke="#a9c1f7" />
        <path d={rota} className={estilos.pontos} stroke="#2563eb" mask={`url(#${id})`} />
        {paradas.map(({ nome, x, y, textoX, textoY, centro }) => (
          <g key={nome}>
            <circle cx={x} cy={y} r="13" fill="#fff" stroke="#2563eb" strokeWidth="7" />
            <text x={textoX} y={textoY} textAnchor={centro ? 'middle' : 'start'}>{nome}</text>
          </g>
        ))}
      </svg>
      <span className={estilos.viajante} style={{ offsetPath: `path('${rota}')` }} />
      <span className={estilos.fim} style={fim}><span className={estilos.onda} />?</span>
    </div>
  )
}

export default function NaoEncontrada() {
  return (
    <div className={estilos.pg}>
      <header className={estilos.topo}>
        <Link href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/rephub-logo-azul.svg" alt="RepHub: voltar à página inicial" />
        </Link>
      </header>
      <main className={estilos.cena}>
        <div className={estilos.estrada} aria-hidden="true">
          <svg viewBox="0 0 700 100" preserveAspectRatio="none"><path d={ESTRADA} vectorEffect="non-scaling-stroke" /></svg>
        </div>
        <div className={estilos.texto}>
          <p className={`${estilos.num} ${estilos.e1}`}>404</p>
          <h1 className={`${estilos.titulo} ${estilos.e2}`}>Esta página saiu da rota.</h1>
          <p className={`${estilos.apoio} ${estilos.e2}`}>O endereço que você abriu não existe no RepHub. Confira o link ou volte para o começo.</p>
          <div className={`${estilos.acoes} ${estilos.e3}`}>
            <Link href="/" className={estilos.primario}>Voltar para o início<ArrowRight size={20} aria-hidden="true" /></Link>
            <Link href="/login" className={estilos.secundario}>Entrar na conta</Link>
          </div>
        </div>
        <div className={estilos.lugar} aria-hidden="true">
          <div className={estilos.chega}>
            <div className={estilos.tablet}>
              <span className={estilos.camera} />
              <span className={estilos.botao} />
              <div className={estilos.tela}>
                <div className={estilos.menu}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo/rephub-simbolo-branco.svg" alt="" />
                  <span><House size={24} /></span>
                  <span><ShoppingBag size={24} /></span>
                  <span><Tag size={24} /></span>
                  <span className={estilos.on}><MapPin size={24} /></span>
                  <span><ChartNoAxesColumn size={24} /></span>
                </div>
                {MAPAS.map((mapa) => <Mapa key={mapa.id} {...mapa} />)}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
