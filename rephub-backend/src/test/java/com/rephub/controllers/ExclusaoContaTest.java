package com.rephub.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.Map;
import java.util.TreeMap;

import org.bson.Document;
import org.junit.jupiter.api.Test;

import com.rephub.ApiIntegracao;
import com.rephub.models.TokenRedefinicaoSenha;

/** Excluir a conta apaga tudo o que é do usuário, em todas as coleções, e nada dos outros. */
class ExclusaoContaTest extends ApiIntegracao {

    @Test
    void excluirContaApagaTodosOsDadosSoDoDono() throws Exception {
        String tokenA = cadastrarELogar("a@teste.com");
        String tokenB = cadastrarELogar("b@teste.com");
        String idA = criarDados(tokenA);
        String idB = criarDados(tokenB);
        Map<String, Long> dadosDeB = documentosQueCitam(idB);
        // garante que o teste cobre cada coleção; uma coleção nova com dono deve entrar aqui e na exclusão
        assertThat(documentosQueCitam(idA)).containsOnlyKeys("usuarios", "refresh_tokens", "tokens_redefinicao_senha",
                "marcas", "pedidos", "prepostos", "pagamentos_comissao", "viagens", "despesas", "categorias_despesa");

        como(tokenA, delete("/api/usuarios/me"), "{\"senha\":\"errada\"}").andExpect(status().isBadRequest());
        assertThat(documentosQueCitam(idA)).hasSize(10);

        como(tokenA, delete("/api/usuarios/me"), "{\"senha\":\"" + SENHA + "\"}").andExpect(status().isNoContent());

        assertThat(documentosQueCitam(idA)).isEmpty();
        assertThat(documentosQueCitam(idB)).isEqualTo(dadosDeB);
    }

    /** Um item de cada tipo para o usuário do token; devolve o id dele. */
    private String criarDados(String token) throws Exception {
        String id = ler(como(token, get("/api/usuarios/me")), "$.id");
        String hoje = LocalDate.now().toString();

        String marca = ler(como(token, post("/api/marcas"), "{\"nome\":\"Marca\"}"), "$.id");
        String preposto = ler(como(token, post("/api/prepostos"), "{\"nome\":\"Ana\",\"dataInicio\":\"" + hoje + "\"}"), "$.id");
        como(token, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + marca + "\"},\"cliente\":\"Cliente\",\"quantPares\":1,"
                + "\"valorTotal\":100,\"comissaoPercentual\":5,\"valorComissao\":5,\"estado\":\"CE\",\"cidade\":\"Fortaleza\","
                + "\"prepostoId\":\"" + preposto + "\",\"comissaoPrepostoPercentual\":3}")
                .andExpect(status().isOk());
        como(token, post("/api/prepostos/" + preposto + "/pagamentos"),
                "{\"valor\":1,\"data\":\"" + hoje + "\",\"forma\":\"PIX\"}").andExpect(status().isCreated());
        como(token, post("/api/categorias-despesa"), "{\"nome\":\"Lavanderia\"}").andExpect(status().is2xxSuccessful());
        String viagem = ler(como(token, post("/api/viagens"),
                "{\"titulo\":\"Viagem\",\"dataInicio\":\"" + hoje + "\"}"), "$.id");
        como(token, post("/api/viagens/" + viagem + "/despesas"), "{\"categoria\":\"HOSPEDAGEM\",\"descricao\":\"Hotel\","
                + "\"valor\":10,\"data\":\"" + hoje + "\",\"formaPagamento\":\"PIX\"}").andExpect(status().isCreated());

        TokenRedefinicaoSenha redefinicao = new TokenRedefinicaoSenha();
        redefinicao.setUsuarioId(id);
        redefinicao.setTokenHash("hash-" + id);
        mongoTemplate.save(redefinicao);
        return id;
    }

    /** Quantos documentos de cada coleção trazem o id do usuário, em qualquer campo. */
    private Map<String, Long> documentosQueCitam(String usuarioId) {
        Map<String, Long> total = new TreeMap<>();
        for (String colecao : mongoTemplate.getCollectionNames()) {
            for (Document doc : mongoTemplate.getCollection(colecao).find()) {
                if (doc.toJson().contains(usuarioId)) {
                    total.merge(colecao, 1L, Long::sum);
                }
            }
        }
        return total;
    }
}
