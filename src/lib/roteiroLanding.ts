// Contas do roteiro da landing, separadas do desenho. `u` é o ponto do percurso, de 0 a TOTAL.
export const PESOS = [1.5, 1.4, 1.1, 1.3, 2.7]
export const PASSAGEM = 0.3 // trecho do fim de cada cena gasto na troca para a próxima
export const INICIOS = PESOS.map((_, i) => PESOS.slice(0, i).reduce((a, b) => a + b, 0))
export const TOTAL = PESOS.reduce((a, b) => a + b, 0)

const ULTIMA = PESOS.length - 1

export type Modo = 'fixo' | 'solto' | 'parado'

// Avanço de um trecho [de, ate], limitado a 0..1
export const entre = (p: number, de: number, ate: number) => Math.min(Math.max((p - de) / (ate - de), 0), 1)
export const suave = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

// fixo: preso na tela e conduzido pela rolagem; solto: roda sozinho; parado: só pelos botões
export function modoDoPalco(altura: number, largura: number, reduzido: boolean): Modo {
  if (reduzido) return 'parado'
  return altura >= (largura >= 1024 ? 600 : 480) && altura <= 1400 ? 'fixo' : 'solto'
}

export function cenaEm(u: number): { indice: number; avanco: number; posicao: number } {
  let indice = ULTIMA
  while (indice > 0 && u < INICIOS[indice]) indice--
  const dentro = u - INICIOS[indice]
  const util = PESOS[indice] - (indice < ULTIMA ? PASSAGEM : 0)
  return {
    indice,
    avanco: entre(dentro, 0, util),
    posicao: indice < ULTIMA ? indice + suave(entre(dentro, util, PESOS[indice])) : ULTIMA,
  }
}

// Ponto em que a cena já terminou de se montar; na última, com a primeira medida do relatório na tela
export function pontoPronto(indice: number): number {
  return INICIOS[indice] + (indice < ULTIMA ? (PESOS[indice] - PASSAGEM) * 0.98 : PESOS[ULTIMA] * 0.22)
}
