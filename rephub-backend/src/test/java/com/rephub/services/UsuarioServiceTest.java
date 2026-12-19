package com.rephub.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.rephub.dto.AtualizarPerfilRequest;
import com.rephub.exceptions.SenhaInvalidaException;
import com.rephub.models.Usuario;
import com.rephub.repositories.UsuarioRepository;

// Sem banco: repositório e refresh tokens simulados
@ExtendWith(MockitoExtension.class)
class UsuarioServiceTest {

    @Mock private UsuarioRepository repository;
    @Mock private RefreshTokenService refreshTokenService;
    @Mock private MongoTemplate mongoTemplate;
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private UsuarioService service;

    @BeforeEach
    void preparar() {
        service = new UsuarioService(repository, encoder, refreshTokenService, mongoTemplate);
    }

    @Test
    void cadastroGuardaSoOHashDaSenhaEDataDeCadastro() {
        when(repository.save(any())).thenAnswer(i -> i.getArgument(0));
        Usuario novo = new Usuario();
        novo.setEmail("novo@teste.com");
        novo.setSenha("Senha@12345");

        Usuario salvo = service.createUsuario(novo);

        assertThat(salvo.getSenha()).isNotEqualTo("Senha@12345");
        assertThat(encoder.matches("Senha@12345", salvo.getSenha())).isTrue();
        assertThat(salvo.getDataCadastro()).isNotNull();
        // tokens de uma conta antiga com o mesmo e-mail não valem para esta
        assertThat(salvo.getTokensValidosDesde()).isNotNull().isBeforeOrEqualTo(Instant.now());
    }

    @Test
    void cadastroComEmailDuplicadoRepassaOErroDoIndiceUnico() {
        when(repository.save(any())).thenThrow(new DuplicateKeyException("email"));
        Usuario novo = new Usuario();
        novo.setSenha("Senha@12345");

        // o controller transforma em 409 "Já existe uma conta com esse e-mail"
        assertThatThrownBy(() -> service.createUsuario(novo)).isInstanceOf(DuplicateKeyException.class);
    }

    @Test
    void alterarSenhaComSenhaAtualCertaTrocaEDerrubaAsSessoes() {
        Usuario usuario = existente("Senha@12345");

        service.alterarSenha("u@teste.com", "Senha@12345", "Nova@123456");

        assertThat(encoder.matches("Nova@123456", usuario.getSenha())).isTrue();
        assertThat(usuario.getTokensValidosDesde()).isNotNull();
        verify(repository).save(usuario);
        verify(refreshTokenService).revogarTodosDoUsuario("id-u");
    }

    @Test
    void alterarSenhaComSenhaAtualErradaNaoTrocaNada() {
        Usuario usuario = existente("Senha@12345");
        String hashAntigo = usuario.getSenha();

        assertThatThrownBy(() -> service.alterarSenha("u@teste.com", "errada", "Nova@123456"))
                .isInstanceOf(SenhaInvalidaException.class).hasMessage("Senha atual incorreta");

        assertThat(usuario.getSenha()).isEqualTo(hashAntigo);
        verify(repository, never()).save(any());
        verify(refreshTokenService, never()).revogarTodosDoUsuario(any());
    }

    @Test
    void novaSenhaCurtaEhRecusada() {
        existente("Senha@12345");

        assertThatThrownBy(() -> service.alterarSenha("u@teste.com", "Senha@12345", "curta"))
                .isInstanceOf(SenhaInvalidaException.class)
                .hasMessage("A nova senha deve ter pelo menos 8 caracteres");
        verify(repository, never()).save(any());
    }

    @Test
    void alterarSenhaDeUsuarioInexistenteFalha() {
        when(repository.findByEmail("x@teste.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.alterarSenha("x@teste.com", "a", "Nova@123456"))
                .isInstanceOf(UsernameNotFoundException.class);
    }

    @Test
    void atualizarPerfilMudaSoNomeEmailETelefone() {
        Usuario usuario = existente("Senha@12345");
        usuario.setCargo("REPRESENTANTE");
        String hash = usuario.getSenha();
        when(repository.save(any())).thenAnswer(i -> i.getArgument(0));
        AtualizarPerfilRequest req = new AtualizarPerfilRequest();
        req.setNomeCompleto("Nome Novo");
        req.setEmail("  NOVO@Teste.com ");
        req.setTelefone(" ");

        Usuario salvo = service.atualizarPerfil("u@teste.com", req);

        assertThat(salvo.getNomeCompleto()).isEqualTo("Nome Novo");
        assertThat(salvo.getEmail()).isEqualTo("novo@teste.com");
        assertThat(salvo.getTelefone()).isEqualTo("11999999999"); // vazio = manter
        assertThat(salvo.getSenha()).isEqualTo(hash);
        assertThat(salvo.getCargo()).isEqualTo("REPRESENTANTE");
    }

    @Test
    void excluirContaExigeASenha() {
        Usuario usuario = existente("Senha@12345");

        assertThatThrownBy(() -> service.excluirConta("u@teste.com", "errada")).isInstanceOf(SenhaInvalidaException.class);
        verify(repository, never()).delete(any());
        verifyNoInteractions(mongoTemplate);

        service.excluirConta("u@teste.com", "Senha@12345");
        verify(refreshTokenService).revogarTodosDoUsuario("id-u");
        verify(repository).delete(usuario);
    }

    private Usuario existente(String senha) {
        Usuario u = new Usuario();
        u.setId("id-u");
        u.setEmail("u@teste.com");
        u.setTelefone("11999999999");
        u.setSenha(encoder.encode(senha));
        when(repository.findByEmail("u@teste.com")).thenReturn(Optional.of(u));
        return u;
    }
}
