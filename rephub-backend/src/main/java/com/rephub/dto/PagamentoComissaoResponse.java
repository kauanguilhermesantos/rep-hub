package com.rephub.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.rephub.models.FormaPagamento;
import com.rephub.models.PagamentoComissao;

public record PagamentoComissaoResponse(String id, BigDecimal valor, LocalDate data, FormaPagamento forma,
                                        String observacao) {

    public static PagamentoComissaoResponse from(PagamentoComissao p) {
        return new PagamentoComissaoResponse(p.getId(), p.getValor(), p.getData(), p.getForma(), p.getObservacao());
    }
}
