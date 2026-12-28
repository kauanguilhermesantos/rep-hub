package com.rephub.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.rephub.models.FormaPagamento;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class PagamentoComissaoRequest {

    @NotNull(message = "O valor é obrigatório")
    @DecimalMin(value = "0.01", message = "Informe um valor maior que zero")
    @Digits(integer = 10, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais")
    private BigDecimal valor;

    @NotNull(message = "A data é obrigatória")
    @PastOrPresent(message = "A data não pode ser futura")
    private LocalDate data;

    @NotNull(message = "A forma de pagamento é obrigatória")
    private FormaPagamento forma;

    @Size(max = 80, message = "A observação deve ter no máximo 80 caracteres")
    private String observacao;
}
