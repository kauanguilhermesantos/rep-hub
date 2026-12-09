package com.rephub.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.rephub.models.RefreshToken;
import com.rephub.models.TokenRedefinicaoSenha;
import com.rephub.repositories.TokenRedefinicaoSenhaRepository;
import com.rephub.repositories.UsuarioRepository;
import com.rephub.services.EmailService;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test: o deleteAll() nunca atinge o banco real.
// Limites por IP altos: todas as requisições daqui saem do mesmo IP; o teste de 429 usa o limite por e-mail.
@SpringBootTest(properties = { "spring.mongodb.database=rephub_test", "limite-tentativas.recuperacao-ip=1000",
        "limite-tentativas.cadastro-ip=1000", "limite-tentativas.login-ip=1000" })
@AutoConfigureMockMvc
class RecuperacaoSenhaTest {

    // Único por teste: o limite por e-mail é contado em memória e vale entre os testes do mesmo contexto
    private final String email = "recuperacao-" + System.nanoTime() + "@teste.com";
    private static final String SENHA_ANTIGA = "Senha@12345";
    private static final String SENHA_NOVA = "Nova@123456";
    private static final String MENSAGEM = "Se esse e-mail estiver cadastrado, enviamos um link para redefinir a senha.";

    @Autowired private MockMvc mvc;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private TokenRedefinicaoSenhaRepository tokenRepository;
    @Autowired private MongoTemplate mongoTemplate;
    @MockitoBean private EmailService emailService;

    @BeforeEach
    void preparar() throws Exception {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        usuarioRepository.deleteAll();
        tokenRepository.deleteAll();
        mongoTemplate.remove(new Query(), RefreshToken.class);
        mvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content(
                "{\"nomeCompleto\":\"Fulano Teste\",\"email\":\"" + email
                        + "\",\"senha\":\"" + SENHA_ANTIGA + "\",\"telefone\":\"11999999999\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void emailExistenteEInexistenteRecebemAMesmaRespostaMasSoOExistenteGeraToken() throws Exception {
        esqueci("ninguem@teste.com").andExpect(status().isOk()).andExpect(content().string(MENSAGEM));
        verify(emailService, after(1000).never()).enviarRedefinicaoSenha(anyString(), anyString());
        assertThat(tokenRepository.count()).isZero();

        esqueci(email).andExpect(status().isOk()).andExpect(content().string(MENSAGEM));
        verify(emailService, timeout(5000)).enviarRedefinicaoSenha(eq(email), anyString());
        assertThat(tokenRepository.count()).isEqualTo(1);
    }

    @Test
    void bancoGuardaSoOHashDoToken() throws Exception {
        String token = pedirToken();
        TokenRedefinicaoSenha salvo = tokenRepository.findAll().get(0);
        assertThat(salvo.getTokenHash()).isNotEqualTo(token).hasSize(64);
        assertThat(salvo.getExpiraEm()).isBetween(LocalDateTime.now().plusMinutes(29), LocalDateTime.now().plusMinutes(31));
    }

    @Test
    void tokenValidoTrocaASenhaEDerrubaAsSessoes() throws Exception {
        login(SENHA_ANTIGA).andExpect(status().isOk());
        String token = pedirToken();

        redefinir(token, SENHA_NOVA).andExpect(status().isOk());

        login(SENHA_ANTIGA).andExpect(status().isUnauthorized());
        login(SENHA_NOVA).andExpect(status().isOk());
        // só o refresh token do login com a senha nova sobrou
        assertThat(mongoTemplate.count(new Query(), RefreshToken.class)).isEqualTo(1);
    }

    @Test
    void tokenJaUsadoNaoValeDeNovo() throws Exception {
        String token = pedirToken();
        redefinir(token, SENHA_NOVA).andExpect(status().isOk());
        linkInvalido(redefinir(token, "Outra@123456"));
    }

    @Test
    void tokenExpiradoNaoVale() throws Exception {
        String token = pedirToken();
        TokenRedefinicaoSenha salvo = tokenRepository.findAll().get(0);
        salvo.setExpiraEm(LocalDateTime.now().minusMinutes(1));
        tokenRepository.save(salvo);

        linkInvalido(redefinir(token, SENHA_NOVA));
    }

    @Test
    void tokenInventadoNaoVale() throws Exception {
        linkInvalido(redefinir("token-inventado", SENHA_NOVA));
    }

    @Test
    void pedirDeNovoInvalidaOTokenAnterior() throws Exception {
        String primeiro = pedirToken();
        clearInvocations(emailService);
        String segundo = pedirToken();

        linkInvalido(redefinir(primeiro, SENHA_NOVA));
        redefinir(segundo, SENHA_NOVA).andExpect(status().isOk());
    }

    @Test
    void senhaFracaEhRecusadaSemGastarOToken() throws Exception {
        String token = pedirToken();
        redefinir(token, "fraca").andExpect(status().isBadRequest()).andExpect(jsonPath("$.novaSenha").exists());
        redefinir(token, SENHA_NOVA).andExpect(status().isOk());
    }

    @Test
    void muitosPedidosParaOMesmoEmailRetornam429() throws Exception {
        // e-mail sem conta: conta igual (não revela nada) e não deixa envios assíncronos vazando para o próximo teste
        String semConta = "sem-conta-" + email;
        for (int i = 0; i < 3; i++) {
            esqueci(semConta).andExpect(status().isOk());
        }
        esqueci(semConta).andExpect(status().isTooManyRequests());
    }

    private String pedirToken() throws Exception {
        esqueci(email).andExpect(status().isOk());
        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        verify(emailService, timeout(5000).times(1)).enviarRedefinicaoSenha(eq(email), token.capture());
        // o token só é usado depois de gravado: espera o envio assíncrono terminar de salvar
        assertThat(tokenRepository.count()).isEqualTo(1);
        return token.getValue();
    }

    private void linkInvalido(ResultActions resultado) throws Exception {
        resultado.andExpect(status().isBadRequest()).andExpect(content().string("Link inválido ou expirado"));
    }

    private ResultActions esqueci(String email) throws Exception {
        return mvc.perform(post("/api/auth/esqueci-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}"));
    }

    private ResultActions redefinir(String token, String novaSenha) throws Exception {
        return mvc.perform(post("/api/auth/redefinir-senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + token + "\",\"novaSenha\":\"" + novaSenha + "\"}"));
    }

    private ResultActions login(String senha) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}"));
    }
}
