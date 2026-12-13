package com.rephub.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Date;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;

import com.rephub.models.RefreshToken;
import com.rephub.repositories.UsuarioRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test: o deleteAll() nunca atinge o banco real
@SpringBootTest(properties = { "spring.mongodb.database=rephub_test", "limite-tentativas.cadastro-ip=1000",
        "limite-tentativas.login-ip=1000" })
@AutoConfigureMockMvc
class InvalidacaoTokenTest {

    private static final String EMAIL = "troca@teste.com";
    private static final String CADASTRO = "{\"nomeCompleto\":\"Fulano Teste\",\"email\":\"" + EMAIL
            + "\",\"senha\":\"Senha@12345\",\"telefone\":\"11999999999\"}";

    @Autowired private MockMvc mvc;
    @Autowired private UsuarioRepository repository;
    @Autowired private MongoTemplate mongoTemplate;
    @Value("${jwt.secret}") private String secret;

    private String tokenAntigo;

    @BeforeEach
    void preparar() throws Exception {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        repository.deleteAll();
        mongoTemplate.remove(new org.springframework.data.mongodb.core.query.Query(), RefreshToken.class);
        cadastrar();
        // emitido 1 min atrás: a invalidação tem precisão de segundos
        tokenAntigo = "Bearer " + Jwts.builder().subject(EMAIL)
                .issuedAt(new Date(System.currentTimeMillis() - 60_000))
                .expiration(new Date(System.currentTimeMillis() + 3_600_000))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes())).compact();
    }

    @Test
    void tokenAntigoContinuaValendoSemTroca() throws Exception {
        // o cadastro foi agora, então um token "de antes do cadastro" já cai; simula conta antiga sem o campo
        var usuario = repository.findByEmail(EMAIL).orElseThrow();
        usuario.setTokensValidosDesde(null);
        repository.save(usuario);

        mvc.perform(get("/api/usuarios/me").header("Authorization", tokenAntigo)).andExpect(status().isOk());
    }

    @Test
    void trocaDeSenhaInvalidaTokenAntigoEDevolveUmNovo() throws Exception {
        String tokenAtual = "Bearer " + login();

        MockHttpServletResponse resposta = mvc.perform(put("/api/usuarios/me/senha").header("Authorization", tokenAtual)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"senhaAtual\":\"Senha@12345\",\"novaSenha\":\"Nova@123456\"}"))
                .andExpect(status().isNoContent()).andReturn().getResponse();

        mvc.perform(get("/api/usuarios/me").header("Authorization", tokenAntigo)).andExpect(status().isUnauthorized());
        String tokenNovo = resposta.getCookie(CookiesAutenticacao.ACCESS).getValue();
        mvc.perform(get("/api/usuarios/me").header("Authorization", "Bearer " + tokenNovo)).andExpect(status().isOk());

        // refresh tokens de antes da troca foram revogados
        assertThat(mongoTemplate.count(new org.springframework.data.mongodb.core.query.Query(), RefreshToken.class)).isEqualTo(1);
    }

    @Test
    void contaExcluidaERecriadaNaoAceitaTokenAntigo() throws Exception {
        mvc.perform(delete("/api/usuarios/me").header("Authorization", "Bearer " + login())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"senha\":\"Senha@12345\"}"))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/usuarios/me").header("Authorization", tokenAntigo)).andExpect(status().isUnauthorized());

        cadastrar(); // mesmo e-mail, conta nova
        mvc.perform(get("/api/usuarios/me").header("Authorization", tokenAntigo)).andExpect(status().isUnauthorized());
    }

    @Test
    void loginGravaOsTokensSoEmCookiesHttpOnly() throws Exception {
        MockHttpServletResponse resposta = loginResposta();

        assertThat(resposta.getContentAsString()).doesNotContain(resposta.getCookie(CookiesAutenticacao.ACCESS).getValue());
        Cookie access = resposta.getCookie(CookiesAutenticacao.ACCESS);
        Cookie refresh = resposta.getCookie(CookiesAutenticacao.REFRESH);
        assertThat(access.isHttpOnly()).isTrue();
        assertThat(access.getSecure()).isTrue();
        assertThat(access.getAttribute("SameSite")).isEqualTo("Lax");
        assertThat(refresh.isHttpOnly()).isTrue();
        assertThat(refresh.getPath()).isEqualTo("/api/auth");

        // o cookie sozinho autentica as rotas protegidas
        mvc.perform(get("/api/usuarios/me").cookie(access)).andExpect(status().isOk());
    }

    @Test
    void refreshELogoutUsamOCookieMesmoComAccessTokenVencidoNoNavegador() throws Exception {
        Cookie refresh = loginResposta().getCookie(CookiesAutenticacao.REFRESH);
        Cookie accessVencido = new Cookie(CookiesAutenticacao.ACCESS, "token-vencido");

        MockHttpServletResponse renovado = mvc.perform(post("/api/auth/refresh").cookie(accessVencido, refresh))
                .andExpect(status().isNoContent()).andReturn().getResponse();
        Cookie novoRefresh = renovado.getCookie(CookiesAutenticacao.REFRESH);
        mvc.perform(get("/api/usuarios/me").cookie(renovado.getCookie(CookiesAutenticacao.ACCESS))).andExpect(status().isOk());

        // o refresh antigo foi rotacionado: não vale mais e a resposta apaga os cookies
        MockHttpServletResponse recusado = mvc.perform(post("/api/auth/refresh").cookie(refresh))
                .andExpect(status().isUnauthorized()).andReturn().getResponse();
        assertThat(recusado.getCookie(CookiesAutenticacao.ACCESS).getMaxAge()).isZero();

        MockHttpServletResponse saida = mvc.perform(post("/api/auth/logout").cookie(accessVencido, novoRefresh))
                .andExpect(status().isNoContent()).andReturn().getResponse();
        assertThat(saida.getCookie(CookiesAutenticacao.ACCESS).getMaxAge()).isZero();
        assertThat(saida.getCookie(CookiesAutenticacao.REFRESH).getMaxAge()).isZero();
        mvc.perform(post("/api/auth/refresh").cookie(novoRefresh)).andExpect(status().isUnauthorized());
    }

    private void cadastrar() throws Exception {
        mvc.perform(post("/api/usuarios")
                .contentType(MediaType.APPLICATION_JSON).content(CADASTRO)).andExpect(status().isOk());
    }

    private String login() throws Exception {
        return loginResposta().getCookie(CookiesAutenticacao.ACCESS).getValue();
    }

    private MockHttpServletResponse loginResposta() throws Exception {
        return mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL + "\",\"senha\":\"Senha@12345\"}"))
                .andExpect(status().isOk()).andReturn().getResponse();
    }
}
