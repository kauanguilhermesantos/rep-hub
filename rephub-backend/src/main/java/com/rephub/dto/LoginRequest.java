package com.rephub.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LoginRequest {
    @NotBlank(message = "O e-mail é obrigatório")
    private String email;

    @NotBlank(message = "A senha é obrigatória")
    private String senha;

    // E-mail sempre em minúsculas: evita contas duplicadas por diferença de maiúsculas
    public void setEmail(String email) {
        this.email = email == null ? null : email.trim().toLowerCase();
    }
}