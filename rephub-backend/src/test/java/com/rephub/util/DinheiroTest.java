package com.rephub.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class DinheiroTest {

    @Test
    void valorComissaoPreposto_calculaComDuasCasasHalfUp() {
        assertThat(Dinheiro.valorComissaoPreposto(1000.0, new BigDecimal("2.50"))).isEqualTo("25.00");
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
    void umDozeAvos_divideComDuasCasasHalfUp() {
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("120.00"))).isEqualTo("10.00");
        // 100 / 12 = 8.3333 -> 8.33; 0.30 / 12 = 0.025 -> 0.03 (HALF_UP)
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("100.00"))).isEqualTo("8.33");
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("0.30"))).isEqualTo("0.03");
        assertThat(Dinheiro.umDozeAvos(new BigDecimal("0.00"))).isEqualTo("0.00");
    }
}
