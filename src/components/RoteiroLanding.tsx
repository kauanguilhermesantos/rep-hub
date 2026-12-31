'use client'

import { Bed, ChartNoAxesColumn, Check, Eye, Fuel, House, MapPin, ShoppingBag, Tag, Utensils } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import s from '@/app/landing.module.css'
import { formatarMoeda } from '@/lib/formatoMoeda'
import { cenaEm, entre, INICIOS, type Modo, modoDoPalco, PESOS, pontoPronto, suave, TOTAL } from '@/lib/roteiroLanding'

const CENAS = [
  { parada: 'Santa Inês', local: 'Santa Inês, MA', momento: 'Na loja do cliente', titulo: 'O pedido já sai com a comissão calculada.', apoio: 'Lance o pedido ainda na visita. O RepHub multiplica o valor pelo seu percentual e guarda o resultado.' },
  { parada: 'Bacabal', local: 'Bacabal, MA', momento: 'No posto, no hotel, no almoço', titulo: 'Cada gasto entra na conta da viagem.', apoio: 'Registre a despesa na hora, com a categoria e a forma de pagamento.' },
  { parada: 'Caxias', local: 'Caxias, MA', momento: 'Com o cliente ao lado', titulo: 'O cliente vê a tela. Seus números, não.', apoio: 'Um toque esconde todos os valores. Outro toque traz de volta.' },
  { parada: 'Fim do roteiro', local: 'Timon, MA', momento: 'Fim do roteiro', titulo: 'Valeu a pena?', apoio: 'A viagem acabou e a conta já está feita: comissões menos despesas.' },
  { parada: 'De volta em casa', local: 'De volta em casa', momento: 'Relatório do mês', titulo: 'O mês fecha sem planilha.', apoio: 'Os pedidos da estrada já viraram o relatório: quanto vendeu, quanto ganhou e qual marca rendeu mais.' },
]

// Dados fictícios mostrados no aparelho
const CAMPOS = [['Cliente', 'Calçados Silva'], ['Marca', 'Passo Firme'], ['Valor total', '12.400,00'], ['Comissão %', '7,5']]
const LETRAS = CAMPOS.reduce((soma, [, valor]) => soma + valor.length, 0)
const DESPESAS = [
  { nome: 'Hotel Bacabal, 1 diária', categoria: 'Hospedagem', detalhe: '07/11 · Cartão de crédito', valor: 240, Icone: Bed },
  { nome: 'Abastecimento Santa Inês', categoria: 'Combustível', detalhe: '06/11 · Pix', valor: 210, Icone: Fuel },
  { nome: 'Abastecimento Caxias', categoria: 'Combustível', detalhe: '08/11 · Cartão de crédito', valor: 140, Icone: Fuel },
  { nome: 'Almoço com cliente', categoria: 'Alimentação', detalhe: '07/11 · Dinheiro', valor: 110, Icone: Utensils },
  { nome: 'Jantar Caxias', categoria: 'Alimentação', detalhe: '08/11 · Pix', valor: 80, Icone: Utensils },
]
const PEDIDOS = [
  ['CS', 'Calçados Silva', 'Passo Firme · 06/11', 'R$ 12.400,00', 'R$ 930,00'],
  ['PC', 'Loja Passo Certo', 'Vento Sul · 07/11', 'R$ 9.200,00', 'R$ 736,00'],
  ['BC', 'Boutique Central', 'Trilha · 08/11', 'R$ 4.740,00', 'R$ 474,00'],
]
const MES = [
  ['Comissão de novembro', 'R$ 3.865,60', '+23%'],
  ['Valor em vendas', 'R$ 48.320,00', '+23%'],
  ['Pares', '1.240', '+18%'],
  ['Pedidos', '37', '+6'],
]
const MARCAS = ['Passo Firme', 'Vento Sul', 'Trilha', 'Aurora', 'Rota Aberta']
// Cada medida do relatório: valor escrito e largura da barra (%) de cada marca
const MEDIDAS: { nome: string; barras: [string, number][] }[] = [
  { nome: 'Comissão', barras: [['R$ 1.468,93', 100], ['R$ 1.043,71', 71], ['R$ 618,50', 42], ['R$ 425,22', 29], ['R$ 309,24', 21]] },
  { nome: 'Comissão média', barras: [['8,5%', 85], ['7,0%', 70], ['10,0%', 100], ['7,0%', 70], ['8,0%', 80]] },
  { nome: 'Valor por pedido', barras: [['R$ 1.234,39', 81], ['R$ 1.491,01', 98], ['R$ 1.030,83', 68], ['R$ 1.518,64', 100], ['R$ 1.289,59', 85]] },
]
const MENU = [House, ShoppingBag, Tag, MapPin, ChartNoAxesColumn]
const MENU_DA_CENA = [1, 3, 3, 3, 4]
const ESTRADA = 'M0 50' + 'c18.2 -61 31.8 -61 50 0c18.2 61 31.8 61 50 0'.repeat(7)

// O desenho roda a cada quadro: os elementos são buscados uma vez só
function coletar(palco: HTMLElement) {
  const todos = (nome: string) => [...palco.querySelectorAll<HTMLElement>(`[data-${nome}]`)]
  const um = (nome: string) => palco.querySelector<HTMLElement>(`[data-${nome}]`)!
  return {
    palco, lugar: um('lugar'), aviso: um('aviso'), traco: um('traco'),
    textos: todos('texto'), passos: todos('passo'), trechos: todos('trecho'), menu: todos('menu'), telas: todos('tela'),
    campos: todos('campo'), despesas: todos('despesa'), conta: todos('conta'), abas: todos('aba'), barras: todos('barra'), valores: todos('valor'),
    toques: todos('toque'), // salvar pedido, ocultar valores, segunda e terceira abas
    r: Object.fromEntries(todos('r').map((e) => [e.dataset.r!, e])),
  }
}
type Pecas = ReturnType<typeof coletar>

const escrever = (e: HTMLElement, texto: string) => { if (e.textContent !== texto) e.textContent = texto }

// O dedo aparece e pressiona quando p passa por `em`
function tocar(e: HTMLElement, p: number, em: number) {
  const forca = Math.max(0, 1 - Math.abs((p - em) / 0.07))
  e.style.opacity = String(forca)
  e.style.transform = `scale(${1.25 - 0.45 * forca})`
}

function desenhar(el: Pecas, u: number) {
  const { indice, avanco, posicao } = cenaEm(u)
  const atual = Math.round(posicao)
  const em = (cena: number) => (indice > cena ? 1 : indice < cena ? 0 : avanco)

  // Trajetória: anda o tempo todo, não só na troca de tela
  const via = indice + entre(u - INICIOS[indice], 0, PESOS[indice])
  el.palco.style.setProperty('--via', String(via))
  el.palco.style.setProperty('--noite', String(Math.max(0, 1 - Math.abs(posicao - 3) * 1.6)))
  el.trechos.forEach((e, k) => {
    const feito = entre(via, k, k + 1)
    e.style.setProperty('--s', String(feito))
    e.toggleAttribute('data-anda', feito > 0 && feito < 1)
  })

  // As telas trocam dentro do aparelho, como no aplicativo
  el.telas.forEach((e, k) => {
    const x = k - posicao
    e.style.visibility = Math.abs(x) < 1 ? 'visible' : 'hidden'
    e.style.transform = `translateX(${x > 0 ? x * 100 : x * 30}%)`
  })
  el.textos.forEach((e, k) => {
    const x = k - posicao
    e.style.opacity = String(Math.max(0, 1 - Math.abs(x) * 2.2))
    e.style.transform = `translateY(${x * 48}px)`
  })
  el.passos.forEach((e, k) => {
    e.toggleAttribute('data-feito', k <= atual)
    if (k === atual) e.setAttribute('aria-current', 'step')
    else e.removeAttribute('aria-current')
  })
  el.menu.forEach((e, k) => e.toggleAttribute('data-on', k === MENU_DA_CENA[atual]))

  // 1: o pedido é digitado, salvo com um toque e confirmado
  const p1 = em(0)
  const digitando = p1 < 0.56
  let resta = Math.round(LETRAS * entre(p1, 0.03, 0.55))
  el.campos.forEach((e, k) => {
    const valor = CAMPOS[k][1]
    escrever(e, valor.slice(0, Math.max(0, resta)))
    e.toggleAttribute('data-ativo', digitando && resta >= 0 && resta < valor.length)
    // O valor do pedido só aparece no resumo depois de digitado por inteiro
    if (k === 2) escrever(el.r.valor, resta >= valor.length ? `R$ ${valor}` : '—')
    resta -= valor.length
  })
  escrever(el.r.pct, digitando ? '—' : '7,5%')
  escrever(el.r.comissao, digitando ? '—' : formatarMoeda(930 * suave(entre(p1, 0.55, 0.68))))
  tocar(el.toques[0], p1, 0.77)
  const aviso = suave(entre(p1, 0.79, 0.88))
  el.aviso.style.opacity = String(aviso)
  el.aviso.style.transform = `translateY(${(1 - aviso) * (window.innerWidth < 700 ? 40 : -40)}px)`

  // 2: as despesas caem uma a uma e o total soma junto
  let soma = 0
  el.despesas.forEach((e, k) => {
    const t = suave(entre(em(1), 0.02 + k * 0.15, 0.2 + k * 0.15))
    soma += DESPESAS[k].valor * t
    e.style.opacity = String(t)
    e.style.transform = `translateY(${(1 - t) * -30}px)`
  })
  escrever(el.r.gastos, formatarMoeda(soma))

  // 3: um toque esconde os valores
  tocar(el.toques[1], em(2), 0.42)
  const oculto = em(2) > 0.44
  el.telas[2].classList.toggle(s.oculto, oculto)
  escrever(el.r.olho, oculto ? 'Mostrar valores' : 'Ocultar valores')

  // 4: a conta se monta linha a linha
  const linhas = [entre(em(3), 0.03, 0.25), entre(em(3), 0.2, 0.42), entre(em(3), 0.48, 0.85)].map(suave)
  el.conta.forEach((e, k) => {
    e.style.opacity = String(Math.min(1, linhas[k] * 1.5))
    e.style.transform = k < 2 ? `translateX(${(1 - linhas[k]) * -60}px)` : `translateY(${(1 - linhas[k]) * 60}px)`
  })
  el.traco.style.transform = `scaleX(${entre(em(3), 0.4, 0.52)})`
  escrever(el.r.comissoes, formatarMoeda(2140 * linhas[0]))
  escrever(el.r.despesas, formatarMoeda(780 * linhas[1]))
  escrever(el.r.lucro, formatarMoeda(1360 * linhas[2]))

  // 5: as três medidas do relatório, uma por vez
  const m = Math.min(em(4) * 3, 2.9999)
  const aba = Math.floor(m)
  const cresce = suave(entre(m - aba, 0.02, 0.45))
  el.abas.forEach((e, k) => {
    e.toggleAttribute('data-on', k === aba)
    ;(e.lastElementChild as HTMLElement).style.transform = `scaleX(${k === aba ? m - aba : 0})`
  })
  tocar(el.toques[2], m, 0.98)
  tocar(el.toques[3], m, 1.98)
  el.barras.forEach((e, k) => { e.style.width = `${MEDIDAS[aba].barras[k][1] * cresce}%` })
  el.valores.forEach((e, k) => escrever(e, MEDIDAS[aba].barras[k][0]))
}

const Rotulo = ({ children }: { children: string }) => <p className={s.aRot}><span />{children}</p>
const Toque = () => <span className={s.toque} data-toque />

export default function RoteiroLanding() {
  const palcoRef = useRef<HTMLDivElement>(null)
  // Estado do palco fora do React: muda a cada quadro
  const estado = useRef({ u: 0, modo: undefined as Modo | undefined, pausado: false, antes: 0, agendar: () => {} })
  const [pausado, setPausado] = useState(false)

  useEffect(() => {
    const est = estado.current
    const el = coletar(palcoRef.current!)
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)')
    let quadro = 0

    const medir = (agora: number) => {
      quadro = 0
      // clientHeight não muda quando a barra do navegador do celular recolhe
      const altura = document.documentElement.clientHeight
      const largura = window.innerWidth
      const largo = largura >= 1024
      const modo = modoDoPalco(altura, largura, reduzido.matches)
      if (modo !== est.modo) {
        est.modo = modo
        el.palco.classList.toggle(s.fixo, modo === 'fixo')
        el.palco.classList.toggle(s.parado, modo === 'parado')
        if (modo === 'parado') est.u = pontoPronto(0)
      }

      const [w, h] = largo ? [928, 688] : largura >= 700 ? [560, 760] : [460, 640]
      const folga = largo ? 64 : altura < 620 ? 20 : 48
      const escala = Math.min(el.lugar.clientWidth / w, (el.lugar.clientHeight - folga) / h, 1.35)
      const caixa = el.palco.getBoundingClientRect()

      let entra = 0
      if (modo === 'fixo') {
        est.u = entre(-caixa.top, 0, caixa.height - altura) * TOTAL
        entra = entre(caixa.top, 0, altura * 0.9)
      } else if (modo === 'solto' && !est.pausado) {
        // Fora da tela o relógio para; a rolagem chama de novo
        if (caixa.bottom > 0 && caixa.top < window.innerHeight) {
          est.u = (est.u + (est.antes ? Math.min(agora - est.antes, 100) : 0) / 3200) % TOTAL
          est.antes = agora
          est.agendar()
        } else est.antes = 0
      }

      el.palco.style.setProperty('--tw', String(w))
      el.palco.style.setProperty('--th', String(h))
      el.palco.style.setProperty('--k', String(escala))
      el.palco.style.setProperty('--entra', String(entra))
      desenhar(el, est.u)
    }

    est.agendar = () => { if (!quadro) quadro = requestAnimationFrame(medir) }
    est.agendar()
    window.addEventListener('scroll', est.agendar, { passive: true })
    window.addEventListener('resize', est.agendar)
    reduzido.addEventListener('change', est.agendar)
    return () => {
      window.removeEventListener('scroll', est.agendar)
      window.removeEventListener('resize', est.agendar)
      reduzido.removeEventListener('change', est.agendar)
      cancelAnimationFrame(quadro)
    }
  }, [])

  const pausar = (valor: boolean) => {
    estado.current.pausado = valor
    estado.current.antes = 0
    setPausado(valor)
    estado.current.agendar()
  }

  const ir = (u: number) => {
    const palco = palcoRef.current!
    if (estado.current.modo === 'fixo') {
      const percurso = palco.offsetHeight - document.documentElement.clientHeight
      window.scrollTo({ top: palco.getBoundingClientRect().top + window.scrollY + (u / TOTAL) * percurso, behavior: 'smooth' })
      return
    }
    estado.current.u = u
    pausar(true)
  }

  return (
    // Já nasce "fixo", o caso comum: a página não muda de altura quando o JavaScript carrega
    <div id="roteiro" ref={palcoRef} className={`${s.vPalco} ${s.fixo}`}>
      <div className={s.vQuadro}>
        <div className={s.vNoite} aria-hidden="true" />
        <div className={s.vDentro}>
          <div className={s.vLado}>
            <div className={s.vTextos}>
              {CENAS.map((c) => (
                <div key={c.parada} className={s.vTexto} data-texto>
                  <p className={s.vLocal}>{c.local}<span>{c.momento}</span></p>
                  <h2>{c.titulo}</h2>
                  <p className={s.vApoio}>{c.apoio}</p>
                </div>
              ))}
            </div>
            <nav aria-label="Paradas do roteiro">
              <ol className={s.vPassos}>
                {CENAS.map((c, i) => (
                  <li key={c.parada}>
                    <button type="button" className={s.vPasso} data-passo onClick={() => ir(pontoPronto(i))}>
                      <span className={s.vN}>{i + 1}</span><span className={s.vNome}>{c.parada}</span>
                    </button>
                    {i < CENAS.length - 1 && <span className={s.vTrecho} data-trecho aria-hidden="true"><span /><span /><i /></span>}
                  </li>
                ))}
              </ol>
            </nav>
            <button type="button" className={s.vPausa} onClick={() => pausar(!pausado)}>{pausado ? 'Reproduzir' : 'Pausar'}</button>
          </div>

          {/* O aparelho é ilustração: o que ele mostra já está nos textos das cenas */}
          <div className={s.vLugar} data-lugar aria-hidden="true">
            <span className={s.vRota}>
              <span className={s.vEstrada}>
                {[s.vFalta, s.vFeita].map((classe, i) => (
                  <svg key={i} className={classe} viewBox="0 0 700 100" preserveAspectRatio="none"><path d={ESTRADA} vectorEffect="non-scaling-stroke" /></svg>
                ))}
              </span>
            </span>
            <div className={s.vInclina}>
              <div className={s.tablet}>
                <span className={s.tCamera} /><span className={s.tBotao} />
                <div className={s.tTela}>
                  <div className={s.aMenu}>
                    <img src="/logo/rephub-simbolo-branco.svg" alt="" />
                    {MENU.map((Icone, i) => <span key={i} data-menu><Icone size={24} /></span>)}
                  </div>
                  <div className={s.aCorpo}>
                    <div className={s.aTela} data-tela>
                      <Rotulo>Pedido</Rotulo>
                      <h3>Novo pedido</h3>
                      <div className={s.aPedido}>
                        <div className={s.aForm}>
                          {CAMPOS.map(([nome, valor]) => (
                            <div key={nome} className={s.aCampo}><p>{nome}</p><p className={s.aValor} data-campo>{valor}</p></div>
                          ))}
                          <p className={s.aBotao}>Salvar pedido<Toque /></p>
                        </div>
                        <div className={s.aResumo}>
                          <div className={s.aLinha}><span>Valor do pedido</span><b data-r="valor">R$ 12.400,00</b></div>
                          <div className={s.aLinha}><span>Percentual</span><b data-r="pct">7,5%</b></div>
                          <div className={s.aCom}><Rotulo>Sua comissão</Rotulo><p data-r="comissao">R$ 930,00</p></div>
                        </div>
                      </div>
                      <p className={s.aAviso} data-aviso><Check size={20} strokeWidth={2.5} />Pedido registrado</p>
                    </div>

                    <div className={s.aTela} data-tela>
                      <Rotulo>Gastos da viagem</Rotulo>
                      <h3>Despesas</h3>
                      <ul className={s.aLista}>
                        {DESPESAS.map(({ nome, categoria, detalhe, valor, Icone }) => (
                          <li key={nome} data-despesa>
                            <span className={s.aIc}><Icone size={20} /></span>
                            <div><p>{nome}</p><p><b>{categoria}</b> · {detalhe}</p></div>
                            <p className={s.aNum}>{formatarMoeda(valor)}</p>
                          </li>
                        ))}
                      </ul>
                      <p className={s.aTotal}><span>Total</span><b data-r="gastos">R$ 780,00</b></p>
                    </div>

                    <div className={s.aTela} data-tela>
                      <div className={s.aTopo}>
                        <div><Rotulo>Vendas na viagem</Rotulo><h3>Pedidos associados</h3></div>
                        <p className={s.aSec}><Eye size={20} /><span data-r="olho">Ocultar valores</span><Toque /></p>
                      </div>
                      <ul className={`${s.aLista} ${s.aAltos}`}>
                        {PEDIDOS.map(([sigla, cliente, detalhe, valor, comissao]) => (
                          <li key={sigla}>
                            <span className={s.aIc}>{sigla}</span>
                            <div><p>{cliente}</p><p>{detalhe}</p></div>
                            <div className={s.aNum}><p><span className={s.val}>{valor}</span></p><p>Comissão <span className={s.val}>{comissao}</span></p></div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className={`${s.aTela} ${s.aAzul}`} data-tela>
                      <Rotulo>Roteiro Maranhão</Rotulo>
                      <div className={s.aConta}>
                        <div className={s.aLinha} data-conta><span>Comissões</span><b data-r="comissoes">R$ 2.140,00</b></div>
                        <div className={s.aLinha} data-conta><span>Despesas</span><b>− <i data-r="despesas" className="not-italic">R$ 780,00</i></b></div>
                        <span className={s.aTraco} data-traco />
                        <div data-conta><Rotulo>Lucro da viagem</Rotulo><p className={s.aLucro} data-r="lucro">R$ 1.360,00</p></div>
                      </div>
                    </div>

                    <div className={s.aTela} data-tela>
                      <div className={s.aMes}>
                        {MES.map(([nome, valor, variacao]) => (
                          <div key={nome}><p>{nome}</p><p>{valor}</p><p><b>{variacao}</b> em relação a outubro</p></div>
                        ))}
                      </div>
                      <h3 className={s.aH}>Qual marca mais rendeu</h3>
                      <div className={s.aAbas}>
                        {/* span, e não button: clicável com o mouse, mas sem foco dentro de um aria-hidden */}
                        {MEDIDAS.map(({ nome }, k) => (
                          <span key={nome} data-aba onClick={() => ir(INICIOS[4] + (PESOS[4] * (k + 0.66)) / 3)}>{nome}{k > 0 && <Toque />}<span className={s.aAv} /></span>
                        ))}
                      </div>
                      <ul className={s.aBarras}>
                        {MARCAS.map((marca, k) => (
                          <li key={marca}>
                            <p><span>{marca}</span><b data-valor>{MEDIDAS[0].barras[k][0]}</b></p>
                            <span><span data-barra style={{ width: `${MEDIDAS[0].barras[k][1]}%` }} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
