package com.rephub.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class EsqueciSenhaRequest {
    @NotBlank(message = "O e-mail é obrigatório")
    @Email(message = "Digite um e-mail válido")
    private String email;

    // Mesma normalização do cadastro e do login
    public void setEmail(String email) {
        this.email = email == null ? null : email.trim().toLowerCase();
    }
}
