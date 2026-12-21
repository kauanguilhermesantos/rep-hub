package com.rephub.dto;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

/** Tamanho máximo do nome e da senha no cadastro, no perfil e nas trocas de senha. */
class LimitesUsuarioTest {

    private static final String SENHA_72 = "Aa1@" + "x".repeat(68);
    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void nomeVaiAte120() {
        for (Class<?> dto : new Class<?>[] {CriarUsuarioRequest.class, AtualizarPerfilRequest.class}) {
            assertThat(validator.validateValue(dto, "nomeCompleto", "n".repeat(120))).isEmpty();
            assertThat(validator.validateValue(dto, "nomeCompleto", "n".repeat(121))).singleElement()
                    .satisfies(v -> assertThat(v.getMessage()).isEqualTo("O nome deve ter no máximo 120 caracteres"));
        }
    }

    @Test
    void senhaVaiAte72() {
        senha(CriarUsuarioRequest.class, "senha", "A senha deve ter no máximo 72 caracteres");
        senha(AlterarSenhaRequest.class, "novaSenha", "A nova senha deve ter no máximo 72 caracteres");
        senha(RedefinirSenhaRequest.class, "novaSenha", "A nova senha deve ter no máximo 72 caracteres");
    }

    private void senha(Class<?> dto, String campo, String mensagem) {
        assertThat(validator.validateValue(dto, campo, SENHA_72)).isEmpty();
        assertThat(validator.validateValue(dto, campo, SENHA_72 + "x")).singleElement()
                .satisfies(v -> assertThat(v.getMessage()).isEqualTo(mensagem));
    }
}
