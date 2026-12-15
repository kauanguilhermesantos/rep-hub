package com.rephub.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.rephub.ApiIntegracao;

/** Autenticação (login, 401 sem token) e isolamento: o usuário B nunca lê nem altera dados do A. */
class SegurancaIntegracaoTest extends ApiIntegracao {

    private static final String HOJE = LocalDate.now().toString();

    private String tokenA;
    private String tokenB;
    private String marcaA;
    private String pedidoA;
    private String viagemA;
    private String despesaA;
    private String prepostoA;

    @BeforeEach
    void criarDadosDoA() throws Exception {
        tokenA = cadastrarELogar("a@teste.com");
        tokenB = cadastrarELogar("b@teste.com");

        marcaA = ler(como(tokenA, post("/api/marcas"), "{\"nome\":\"Marca do A\"}"), "$.id");
        prepostoA = ler(como(tokenA, post("/api/prepostos"),
                "{\"nome\":\"Preposto do A\",\"dataInicio\":\"" + HOJE + "\"}"), "$.id");
        pedidoA = ler(como(tokenA, post("/api/pedidos"), pedido(marcaA, "Cliente do A")), "$.id");
        viagemA = ler(como(tokenA, post("/api/viagens"),
                "{\"titulo\":\"Viagem do A\",\"dataInicio\":\"" + HOJE + "\"}"), "$.id");
        despesaA = ler(como(tokenA, post("/api/viagens/" + viagemA + "/despesas"), despesa("Almoço do A")), "$.id");
    }

    // ------------------------------------------------------------ autenticação

    @Test
    void rotasProtegidasSemTokenRespondem401() throws Exception {
        for (String rota : new String[] { "/api/usuarios/me", "/api/pedidos", "/api/marcas", "/api/viagens",
                "/api/prepostos", "/api/relatorios", "/api/viagens/" + viagemA + "/despesas" }) {
            mvc.perform(get(rota)).andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/marcas").contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"X\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenValidoAbreAsRotasELixoDa401() throws Exception {
        como(tokenA, get("/api/usuarios/me")).andExpect(status().isOk()).andExpect(jsonPath("$.email").value("a@teste.com"));
        como("Bearer nao-e-um-jwt", get("/api/usuarios/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void loginComSenhaErradaOuEmailInexistenteDa401() throws Exception {
        for (String corpo : new String[] { "{\"email\":\"a@teste.com\",\"senha\":\"Errada@123\"}",
                "{\"email\":\"ninguem@teste.com\",\"senha\":\"" + SENHA + "\"}" }) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(corpo))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void cadastroComEmailJaUsadoDa409MesmoComMaiusculas() throws Exception {
        mvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content(
                        "{\"nomeCompleto\":\"Outro\",\"email\":\" A@Teste.com \",\"senha\":\"" + SENHA
                                + "\",\"telefone\":\"11988887777\"}"))
                .andExpect(status().isConflict());
    }

    // ------------------------------------------------------------ isolamento

    @Test
    void bNaoLeNemAlteraNemExcluiMarcaDoA() throws Exception {
        assertNaoEncontrado(get("/api/marcas/" + marcaA), null);
        assertNaoEncontrado(put("/api/marcas/" + marcaA), "{\"nome\":\"Hackeada\"}");
        assertNaoEncontrado(patch("/api/marcas/" + marcaA + "/inativar"), null);
        assertNaoEncontrado(delete("/api/marcas/" + marcaA), null);

        como(tokenB, get("/api/marcas")).andExpect(jsonPath("$.length()").value(0));
        como(tokenA, get("/api/marcas/" + marcaA)).andExpect(jsonPath("$.nome").value("Marca do A"))
                .andExpect(jsonPath("$.ativa").value(true));
    }

    @Test
    void bNaoLeNemAlteraNemExcluiPedidoDoA() throws Exception {
        String marcaB = ler(como(tokenB, post("/api/marcas"), "{\"nome\":\"Marca do B\"}"), "$.id");

        assertNaoEncontrado(get("/api/pedidos/" + pedidoA), null);
        assertNaoEncontrado(put("/api/pedidos/" + pedidoA), pedido(marcaB, "Hackeado"));
        assertNaoEncontrado(delete("/api/pedidos/" + pedidoA), null);

        como(tokenB, get("/api/pedidos")).andExpect(jsonPath("$.totalElements").value(0));
        como(tokenB, get("/api/pedidos/recentes")).andExpect(jsonPath("$.length()").value(0));
        como(tokenA, get("/api/pedidos/" + pedidoA)).andExpect(jsonPath("$.cliente").value("Cliente do A"));
    }

    @Test
    void bNaoUsaMarcaNemPrepostoDoANoProprioPedido() throws Exception {
        assertNaoEncontrado(post("/api/pedidos"), pedido(marcaA, "Cliente do B"));

        String marcaB = ler(como(tokenB, post("/api/marcas"), "{\"nome\":\"Marca do B\"}"), "$.id");
        String comPrepostoDoA = pedido(marcaB, "Cliente do B")
                .replace("}", ",\"prepostoId\":\"" + prepostoA + "\",\"comissaoPrepostoPercentual\":2}");
        assertNaoEncontrado(post("/api/pedidos"), comPrepostoDoA);

        como(tokenB, get("/api/pedidos")).andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void bNaoLeNemAlteraViagemNemDespesaDoA() throws Exception {
        String viagemB = ler(como(tokenB, post("/api/viagens"),
                "{\"titulo\":\"Viagem do B\",\"dataInicio\":\"" + HOJE + "\"}"), "$.id");

        assertNaoEncontrado(get("/api/viagens/" + viagemA), null);
        assertNaoEncontrado(put("/api/viagens/" + viagemA), "{\"titulo\":\"Hackeada\",\"dataInicio\":\"" + HOJE + "\"}");
        assertNaoEncontrado(post("/api/viagens/" + viagemA + "/finalizar"), null);
        assertNaoEncontrado(get("/api/viagens/" + viagemA + "/pedidos"), null);
        // B não puxa o pedido do A para a própria viagem
        assertNaoEncontrado(post("/api/viagens/" + viagemB + "/pedidos"), "{\"pedidoIds\":[\"" + pedidoA + "\"]}");

        assertNaoEncontrado(get("/api/viagens/" + viagemA + "/despesas"), null);
        assertNaoEncontrado(post("/api/viagens/" + viagemA + "/despesas"), despesa("Despesa do B"));
        assertNaoEncontrado(put("/api/viagens/" + viagemA + "/despesas/" + despesaA), despesa("Hackeada"));
        assertNaoEncontrado(delete("/api/viagens/" + viagemA + "/despesas/" + despesaA), null);
        // nem pela própria viagem, apontando para a despesa do A
        assertNaoEncontrado(get("/api/viagens/" + viagemB + "/despesas/" + despesaA), null);

        como(tokenB, get("/api/viagens")).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(viagemB));
        como(tokenA, get("/api/viagens/" + viagemA)).andExpect(jsonPath("$.titulo").value("Viagem do A"))
                .andExpect(jsonPath("$.status").value("EM_ANDAMENTO"));
        como(tokenA, get("/api/viagens/" + viagemA + "/despesas"))
                .andExpect(jsonPath("$.despesas.length()").value(1))
                .andExpect(jsonPath("$.despesas[0].descricao").value("Almoço do A"));
    }

    @Test
    void bNaoLeNemAlteraPrepostoDoA() throws Exception {
        assertNaoEncontrado(get("/api/prepostos/" + prepostoA), null);
        assertNaoEncontrado(get("/api/prepostos/" + prepostoA + "/pedidos"), null);
        assertNaoEncontrado(get("/api/prepostos/" + prepostoA + "/resumo"), null);
        assertNaoEncontrado(put("/api/prepostos/" + prepostoA), "{\"nome\":\"Hackeado\",\"dataInicio\":\"" + HOJE + "\"}");
        assertNaoEncontrado(post("/api/prepostos/" + prepostoA + "/inativar"), null);

        como(tokenA, get("/api/prepostos/" + prepostoA)).andExpect(jsonPath("$.nome").value("Preposto do A"))
                .andExpect(jsonPath("$.ativo").value(true));
    }

    @Test
    void relatorioDoBNaoSomaPedidosDoA() throws Exception {
        como(tokenB, get("/api/relatorios")).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPedidos").value(0));
    }

    private void assertNaoEncontrado(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        int status = como(tokenB, req, corpo).andReturn().getResponse().getStatus();
        assertThat(status).as(req.toString()).isEqualTo(404);
    }

    private static String pedido(String marcaId, String cliente) {
        return "{\"marca\":{\"id\":\"" + marcaId + "\"},\"cliente\":\"" + cliente + "\",\"quantPares\":10,"
                + "\"valorTotal\":1000,\"comissaoPercentual\":5,\"valorComissao\":50,"
                + "\"estado\":\"CE\",\"cidade\":\"Fortaleza\",\"data\":\"" + HOJE + "\"}";
    }

    private static String despesa(String descricao) {
        return "{\"categoria\":\"ALIMENTACAO\",\"descricao\":\"" + descricao + "\",\"valor\":45.90,"
                + "\"data\":\"" + HOJE + "\",\"formaPagamento\":\"PIX\"}";
    }
}
