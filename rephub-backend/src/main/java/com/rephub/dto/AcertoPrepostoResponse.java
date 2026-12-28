package com.rephub.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

// Sempre de todo o histórico. saldo = comissaoTotal - totalPago; negativo = pago a mais
public record AcertoPrepostoResponse(BigDecimal comissaoTotal, BigDecimal totalPago, BigDecimal saldo,
                                     long quantidadePagamentos, LocalDate ultimoPagamento) {
}
