package com.rephub.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.rephub.models.Usuario;
import com.rephub.repositories.UsuarioRepository;
import com.rephub.security.CustomUserDetailsService;
import com.rephub.security.JwtService;

// Usa o MONGO_URI (Atlas), mas sempre no banco rephub_test: o deleteAll() nunca atinge o banco real
@SpringBootTest(properties = "spring.mongodb.database=rephub_test")
@AutoConfigureMockMvc
class UsuarioControllerAutorizacaoTest {

    @Autowired private MockMvc mvc;
    @Autowired private UsuarioRepository repository;
    @Autowired private MongoTemplate mongoTemplate;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private CustomUserDetailsService userDetailsService;

    private Usuario b;
    private String tokenA;

    @BeforeEach
    void preparar() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        repository.deleteAll();
        salvar("a@teste.com", "Usuario A");
        b = salvar("b@teste.com", "Usuario B");
        tokenA = "Bearer " + jwtService.generateToken(userDetailsService.loadUserByUsername("a@teste.com"));
    }

    @Test
    void usuarioANaoConsegueLerAlterarNemExcluirUsuarioB() throws Exception {
        String corpo = "{\"nomeCompleto\":\"Hackeado\",\"email\":\"hacker@teste.com\",\"senha\":\"novasenha123\",\"cargo\":\"ADMIN\"}";

        assertBarrado(get("/api/usuarios/" + b.getId()));
        assertBarrado(get("/api/usuarios"));
        assertBarrado(put("/api/usuarios/" + b.getId()).contentType(MediaType.APPLICATION_JSON).content(corpo));
        assertBarrado(put("/api/usuarios/" + b.getId() + "/senha").contentType(MediaType.APPLICATION_JSON)
                .content("{\"senhaAtual\":\"senha12345\",\"novaSenha\":\"novasenha123\"}"));
        assertBarrado(delete("/api/usuarios/" + b.getId()));

        Usuario bDepois = repository.findById(b.getId()).orElseThrow();
        assertThat(bDepois.getNomeCompleto()).isEqualTo("Usuario B");
        assertThat(bDepois.getEmail()).isEqualTo("b@teste.com");
        assertThat(bDepois.getCargo()).isNull();
        assertThat(passwordEncoder.matches("senha12345", bDepois.getSenha())).isTrue();
    }

    @Test
    void putMeIgnoraIdDoCorpoEAlteraSoQuemEstaNoToken() throws Exception {
        mvc.perform(put("/api/usuarios/me").header("Authorization", tokenA).contentType(MediaType.APPLICATION_JSON)
                .content("{\"id\":\"" + b.getId() + "\",\"nomeCompleto\":\"Novo Nome\",\"email\":\"a@teste.com\",\"telefone\":\"11999999999\"}"));

        assertThat(repository.findByEmail("a@teste.com").orElseThrow().getNomeCompleto()).isEqualTo("Novo Nome");
        assertThat(repository.findById(b.getId()).orElseThrow().getNomeCompleto()).isEqualTo("Usuario B");
    }

    private void assertBarrado(MockHttpServletRequestBuilder req) throws Exception {
        MvcResult r = mvc.perform(req.header("Authorization", tokenA)).andReturn();
        assertThat(r.getResponse().getStatus()).as(req.toString()).isIn(403, 404, 405);
    }

    private Usuario salvar(String email, String nome) {
        Usuario u = new Usuario();
        u.setEmail(email);
        u.setNomeCompleto(nome);
        u.setSenha(passwordEncoder.encode("senha12345"));
        return repository.save(u);
    }
}
