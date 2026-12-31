import { describe, expect, it } from 'vitest'
import { cenaEm, INICIOS, modoDoPalco, PESOS, pontoPronto, TOTAL } from './roteiroLanding'

describe('cenaEm', () => {
  it('começa na primeira cena, sem avanço', () => {
    expect(cenaEm(0)).toEqual({ indice: 0, avanco: 0, posicao: 0 })
  })

  it('troca de cena no fim do peso da anterior', () => {
    expect(cenaEm(1.4999).indice).toBe(0)
    expect(cenaEm(1.5)).toEqual({ indice: 1, avanco: 0, posicao: 1 })
  })

  it('na passagem, a cena já terminou e a posição caminha para a próxima', () => {
    const meio = cenaEm(1.35) // a passagem vai de 1,2 a 1,5
    expect(meio.avanco).toBe(1)
    expect(meio.posicao).toBeCloseTo(0.5)
  })

  it('não passa da última cena', () => {
    for (const u of [7.9999, TOTAL, TOTAL + 1]) {
      expect(cenaEm(u).indice).toBe(4)
      expect(cenaEm(u).posicao).toBe(4)
      expect(cenaEm(u).avanco).toBeLessThanOrEqual(1)
    }
  })
})

describe('modoDoPalco', () => {
  it('com movimento reduzido fica parado em qualquer tela', () => {
    expect(modoDoPalco(900, 1440, true)).toBe('parado')
    expect(modoDoPalco(500, 390, true)).toBe('parado')
  })

  it('prende na rolagem quando a cena cabe na tela', () => {
    expect(modoDoPalco(900, 1440, false)).toBe('fixo')
    expect(modoDoPalco(600, 1024, false)).toBe('fixo')
    expect(modoDoPalco(599, 1024, false)).toBe('solto')
  })

  it('no celular, prende na rolagem mesmo com a barra do navegador aberta', () => {
    expect(modoDoPalco(560, 360, false)).toBe('fixo')
    expect(modoDoPalco(480, 390, false)).toBe('fixo')
    expect(modoDoPalco(380, 800, false)).toBe('solto') // celular deitado
  })

  it('roda sozinho em tela baixa ou alta demais', () => {
    expect(modoDoPalco(500, 1440, false)).toBe('solto')
    expect(modoDoPalco(1500, 1440, false)).toBe('solto')
  })
})

it('o ponto pronto de cada cena fica dentro dela, antes da passagem', () => {
  PESOS.forEach((peso, i) => {
    const u = pontoPronto(i)
    expect(u).toBeGreaterThan(INICIOS[i])
    expect(u).toBeLessThan(INICIOS[i] + peso)
    expect(cenaEm(u).posicao).toBe(i)
  })
})
