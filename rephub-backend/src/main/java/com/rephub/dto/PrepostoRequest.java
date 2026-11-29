package com.rephub.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

// Criar e editar preposto. Dono, id e situação (ativo) NÃO são aceitos aqui.
@Data
public class PrepostoRequest {

    @NotBlank(message = "O nome é obrigatório")
    @Size(max = 120, message = "O nome deve ter no máximo 120 caracteres")
    private String nome;

    // Telefone ou e-mail (opcional)
    @Size(max = 120, message = "O contato deve ter no máximo 120 caracteres")
    private String contato;

    @NotNull(message = "A data de início é obrigatória")
    private LocalDate dataInicio;

    // Opcional; não pode ser anterior à data de início (checado no service)
    private LocalDate dataFim;
}
