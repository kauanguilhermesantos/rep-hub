package com.rephub.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Date;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

// Nenhum caso grava no banco; rephub_test só por garantia
@SpringBootTest(properties = "spring.mongodb.database=rephub_test")
@AutoConfigureMockMvc
class JwtAuthenticationFilterTest {

    private static final String ROTA_PROTEGIDA = "/api/usuarios/me";

    @Autowired private MockMvc mvc;
    @Value("${jwt.secret}") private String secret;

    @Test
    void semTokenResponde401() throws Exception {
        mvc.perform(get(ROTA_PROTEGIDA))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string("Token ausente"));
    }

    @Test
    void tokenExpiradoResponde401() throws Exception {
        String token = Jwts.builder().subject("a@teste.com")
                .issuedAt(new Date(System.currentTimeMillis() - 7_200_000))
                .expiration(new Date(System.currentTimeMillis() - 3_600_000))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes())).compact();

        mvc.perform(get(ROTA_PROTEGIDA).header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string("Token expirado"));
    }

    @Test
    void assinaturaInvalidaResponde401() throws Exception {
        SecretKey outraChave = Keys.hmacShaKeyFor("outra-chave-qualquer-com-mais-de-32-bytes!!".getBytes());
        String token = Jwts.builder().subject("a@teste.com")
                .expiration(new Date(System.currentTimeMillis() + 3_600_000))
                .signWith(outraChave).compact();

        mvc.perform(get(ROTA_PROTEGIDA).header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string("Token inválido"));
    }

    @Test
    void tokenMalformadoResponde401() throws Exception {
        mvc.perform(get(ROTA_PROTEGIDA).header("Authorization", "Bearer isso-nao-e-um-jwt"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string("Token inválido"));
        mvc.perform(get(ROTA_PROTEGIDA).header("Authorization", "Bearer "))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string("Token inválido"));
    }
}
