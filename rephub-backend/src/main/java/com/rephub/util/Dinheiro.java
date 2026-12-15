package com.rephub.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Valores monetários de despesas são guardados como centavos (long): soma exata,
 * sem erro de arredondamento de ponto flutuante, e agregável pelo MongoDB
 * (relatórios futuros). Na API eles trafegam como BigDecimal com 2 casas.
 */
public final class Dinheiro {

    private Dinheiro() {
    }

    /** 12.34 -> 1234. Lança ArithmeticException se houver mais de 2 casas (a validação já impede). */
    public static long aCentavos(BigDecimal valor) {
        return valor.setScale(2, RoundingMode.UNNECESSARY).movePointRight(2).longValueExact();
    }

    /** 1234 -> 12.34 */
    public static BigDecimal deCentavos(long centavos) {
        return BigDecimal.valueOf(centavos, 2);
    }

    /** Valores de pedido são Double no modelo atual; converte para BigDecimal com 2 casas. */
    public static BigDecimal deDouble(Double valor) {
        return valor == null ? BigDecimal.ZERO.setScale(2) : BigDecimal.valueOf(valor).setScale(2, RoundingMode.HALF_UP);
    }

    /** 1/12 de um valor (ex.: comissão acumulada do preposto), 2 casas HALF_UP. */
    public static BigDecimal umDozeAvos(BigDecimal valor) {
        return valor.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
    }

    /** Comissão do representante: valor total do pedido × % / 100, 2 casas HALF_UP. Sem percentual vale 0.00. */
    public static double valorComissao(Double valorTotal, Double percentual) {
        return valorComissaoPreposto(valorTotal, percentual == null ? null : BigDecimal.valueOf(percentual)).doubleValue();
    }

    /** valor total do pedido × % do preposto / 100, 2 casas HALF_UP. Sem preposto (percentual null) vale 0.00. */
    public static BigDecimal valorComissaoPreposto(Double valorTotal, BigDecimal percentual) {
        if (percentual == null) {
            return BigDecimal.ZERO.setScale(2);
        }
        return deDouble(valorTotal).multiply(percentual).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }
}
