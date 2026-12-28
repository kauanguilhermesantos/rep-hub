// Saldo negativo: um pedido já pago diminuiu ou foi excluído
export const rotuloSaldo = (saldo: number) => (saldo < 0 ? 'Pago a mais' : 'Falta pagar')

/** Percentual inteiro já pago; nunca mostra 100% enquanto falta pagar */
export function percentualPago(comissaoTotal: number, totalPago: number): number {
  if (comissaoTotal <= 0) return totalPago > 0 ? 100 : 0
  return Math.min(100, Math.floor((totalPago / comissaoTotal) * 100 + 1e-9))
}

/** Subtração de valores em reais, sem sobra de ponto flutuante */
export const subtrair = (a: number, b: number) => Math.round((a - b) * 100) / 100
