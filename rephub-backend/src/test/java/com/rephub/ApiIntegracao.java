package com.rephub;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;
import com.rephub.security.CookiesAutenticacao;

/**
 * Base dos testes de integração da API: aplicação inteira + MockMvc, no banco rephub_test
 * (src/test/resources/config/application.yml). Cada teste começa com o banco vazio.
 */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class ApiIntegracao {

    protected static final String SENHA = "Senha@12345";

    @Autowired protected MockMvc mvc;
    @Autowired protected MongoTemplate mongoTemplate;

    @BeforeEach
    void limparBanco() {
        assertThat(mongoTemplate.getDb().getName()).as("trava contra apagar dados reais").isEqualTo("rephub_test");
        // deleteMany em vez de drop: mantém os índices (ex.: e-mail único) criados na subida da aplicação
        for (String colecao : mongoTemplate.getCollectionNames()) {
            mongoTemplate.getCollection(colecao).deleteMany(new Document());
        }
    }

    /** Cadastra e faz login pela API; devolve o cabeçalho "Bearer ..." do usuário. */
    protected String cadastrarELogar(String email) throws Exception {
        mvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content(
                "{\"nomeCompleto\":\"Usuario Teste\",\"email\":\"" + email + "\",\"senha\":\"" + SENHA
                        + "\",\"telefone\":\"11999999999\"}"))
                .andExpect(status().isOk());
        String token = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getCookie(CookiesAutenticacao.ACCESS).getValue();
        return "Bearer " + token;
    }

    /** Envia a requisição como o usuário do token, com corpo JSON opcional. */
    protected ResultActions como(String token, MockHttpServletRequestBuilder req, String corpo) throws Exception {
        req.header("Authorization", token);
        if (corpo != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(corpo);
        }
        return mvc.perform(req);
    }

    protected ResultActions como(String token, MockHttpServletRequestBuilder req) throws Exception {
        return como(token, req, null);
    }

    /** Valor no caminho JSON (ex.: "$.id") da resposta, que deve ter dado 2xx. */
    protected static <T> T ler(ResultActions resposta, String caminho) throws Exception {
        resposta.andExpect(status().is2xxSuccessful());
        return JsonPath.read(resposta.andReturn().getResponse().getContentAsString(), caminho);
    }
}
