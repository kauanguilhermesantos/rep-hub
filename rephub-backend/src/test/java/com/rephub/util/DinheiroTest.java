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
}
