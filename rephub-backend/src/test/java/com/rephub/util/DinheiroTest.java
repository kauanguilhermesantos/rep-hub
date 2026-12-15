package com.rephub.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class DinheiroTest {

    @Test
    void valorComissaoPreposto_calculaComDuasCasasHalfUp() {
        assertThat(Dinheiro.valorComissaoPreposto(1000.0, new BigDecimal("2.50"))).isEqualTo("25.00");
        // Caso real: pedido de 4999.00, preposto 3% -> 149.97 (sobre o valor do pedido)
        assertThat(Dinheiro.valorComissaoPreposto(4999.0, new BigDecimal("3"))).isEqualTo("149.97");
        // 333.33 × 2.50% = 8.33325 -> 8.33
        assertThat(Dinheiro.valorComissaoPreposto(333.33, new BigDecimal("2.50"))).isEqualTo("8.33");
        // 123.45 × 2.5% = 3.08625 -> 3.09
        assertThat(Dinheiro.valorComissaoPreposto(123.45, new BigDecimal("2.5"))).isEqualTo("3.09");
        // 0.10 × 5% = 0.005 -> 0.01 (HALF_UP)
        assertThat(Dinheiro.valorComissaoPreposto(0.10, new BigDecimal("5"))).isEqualTo("0.01");
    }

    @Test
    void valorComissaoPreposto_semPrepostoValeZero() {
        assertThat(Dinheiro.valorComissaoPreposto(1000.0, null)).isEqualTo("0.00");
        assertThat(Dinheiro.valorComissaoPreposto(null, new BigDecimal("2.50"))).isEqualTo("0.00");
    }

    @Test
    void valorComissao_valorTotalVezesPercentualComDuasCasasHalfUp() {
        assertThat(Dinheiro.valorComissao(4999.0, 3.0)).isEqualTo(149.97);
        // 333,33 × 1,5% = 4,99995 -> 5,00; 10,10 × 2,5% = 0,2525 -> 0,25
        assertThat(Dinheiro.valorComissao(333.33, 1.5)).isEqualTo(5.0);
        assertThat(Dinheiro.valorComissao(10.10, 2.5)).isEqualTo(0.25);
        // 0,1 × 5% = 0,005 -> 0,01: sem erro de ponto flutuante empurrando para baixo
        assertThat(Dinheiro.valorComissao(0.1, 5.0)).isEqualTo(0.01);
        assertThat(Dinheiro.valorComissao(1000.0, null)).isEqualTo(0.0);
    }

    @Test
    void umDozeAvos_divideComDuasCasasHalfUp() {
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("120.00"))).isEqualTo("10.00");
        // 100 / 12 = 8.3333 -> 8.33; 0.30 / 12 = 0.025 -> 0.03 (HALF_UP)
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("100.00"))).isEqualTo("8.33");
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("0.30"))).isEqualTo("0.03");
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("0.00"))).isEqualTo("0.00");
    }
}
