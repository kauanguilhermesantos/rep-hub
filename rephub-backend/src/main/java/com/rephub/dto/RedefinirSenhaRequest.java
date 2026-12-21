package com.rephub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RedefinirSenhaRequest {
    @NotBlank(message = "Link inválido ou expirado")
    private String token;

    // Mesmas regras do cadastro
    @NotBlank(message = "A nova senha é obrigatória")
    @Size(max = 72, message = "A nova senha deve ter no máximo 72 caracteres")
    @Size(min = 8, message = "A nova senha deve ter pelo menos 8 caracteres")
    @Pattern(
            regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^a-zA-Z0-9]).+$",
            message = "A nova senha deve ter letra maiúscula, minúscula, número e caractere especial"
    )
    private String novaSenha;
}
