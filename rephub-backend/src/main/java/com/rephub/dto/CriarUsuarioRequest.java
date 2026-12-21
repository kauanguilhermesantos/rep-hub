package com.rephub.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CriarUsuarioRequest {

    @NotBlank(message = "O nome completo é obrigatório")
    @Size(max = 120, message = "O nome deve ter no máximo 120 caracteres")
    private String nomeCompleto;

    @NotBlank(message = "O e-mail é obrigatório")
    @Email(message = "Digite um e-mail válido")
    private String email;

    @NotBlank(message = "A senha é obrigatória")
    // shortcut: o BCrypt aceita até 72 BYTES; acento vale 2, então uma senha longa e acentuada ainda pode passar daqui
    @Size(max = 72, message = "A senha deve ter no máximo 72 caracteres")
    @Size(min = 8, message = "A senha deve ter pelo menos 8 caracteres")
    @Pattern(
            regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^a-zA-Z0-9]).+$",
            message = "A senha deve ter letra maiúscula, minúscula, número e caractere especial"
    )
    private String senha;

    @NotBlank(message = "O telefone é obrigatório")
    @Size(min = 8, max = 20, message = "Telefone inválido")
    private String telefone;

    // E-mail sempre em minúsculas: evita contas duplicadas por diferença de maiúsculas
    public void setEmail(String email) {
        this.email = email == null ? null : email.trim().toLowerCase();
    }
}