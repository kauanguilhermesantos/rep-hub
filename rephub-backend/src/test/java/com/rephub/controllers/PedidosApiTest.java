package com.rephub.controllers;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.rephub.ApiIntegracao;
import com.rephub.security.CookiesAutenticacao;

/** Pedidos pela API: comissão calculada no servidor, paginação, filtros e validações de entrada. */
class PedidosApiTest extends ApiIntegracao {

    private static final LocalDate HOJE = LocalDate.now();

    private String token;
    private String marca;

    @BeforeEach
    void preparar() throws Exception {
        token = cadastrarELogar("pedidos@teste.com");
        marca = ler(como(token, post("/api/marcas"), "{\"nome\":\"Marca\"}"), "$.id");
    }

    @Test
    void comissaoEValorTotalVezesPercentualComHalfUpIgnorandoOValorEnviado() throws Exception {
        // 333,33 × 1,5% = 4,99995 -> 5,00; o cliente mandou 999 e não vale
        String id = ler(como(token, post("/api/pedidos"), pedido("Cliente", HOJE, "333.33", "1.5", "999")), "$.id");
        como(token, get("/api/pedidos/" + id)).andExpect(jsonPath("$.valorComissao").value(5.0));

        // 4.999,00 × 3% = 149,97
        como(token, put("/api/pedidos/" + id), pedido("Cliente", HOJE, "4999", "3", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valorComissao").value(149.97));
    }

    @Test
    void comissaoDoPrepostoIncideSobreOValorTotal() throws Exception {
        String preposto = ler(como(token, post("/api/prepostos"),
                "{\"nome\":\"Ana\",\"dataInicio\":\"" + HOJE + "\"}"), "$.id");
        String corpo = pedido("Cliente", HOJE, "4999", "5", "249.95")
                .replace("}", ",\"prepostoId\":\"" + preposto + "\",\"comissaoPrepostoPercentual\":3}");

        como(token, post("/api/pedidos"), corpo).andExpect(status().isOk())
                .andExpect(jsonPath("$.valorComissaoPreposto").value(149.97))
                .andExpect(jsonPath("$.prepostoNome").value("Ana"));
        como(token, get("/api/prepostos/" + preposto + "/resumo"))
                .andExpect(jsonPath("$.valorTotalComissaoPreposto").value(149.97))
                .andExpect(jsonPath("$.umDozeAvos").value(12.50)); // 149,97 / 12 = 12,4975
    }

    @Test
    void paginaDeNoMaximo10DoMaisRecenteParaOMaisAntigo() throws Exception {
        for (int i = 1; i <= 12; i++) {
            como(token, post("/api/pedidos"), pedido("Cliente " + i, HOJE.minusDays(i), "100", "10", "10"))
                    .andExpect(status().isOk());
        }

        como(token, get("/api/pedidos?page=0&size=50"))
                .andExpect(jsonPath("$.content.length()").value(10))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(12))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content[0].cliente").value("Cliente 1"))
                .andExpect(jsonPath("$.resumo.totalPedidos").value(12))
                .andExpect(jsonPath("$.resumo.valorTotalVendas").value(1200.0));
        como(token, get("/api/pedidos?page=1"))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[1].cliente").value("Cliente 12"))
                .andExpect(jsonPath("$.last").value(true));
    }

    @Test
    void filtraPorPeriodoEBuscaPorCliente() throws Exception {
        como(token, post("/api/pedidos"), pedido("Loja Centro", HOJE.minusDays(40), "100", "10", "10"));
        como(token, post("/api/pedidos"), pedido("Loja Praia", HOJE.minusDays(5), "200", "10", "20"));
        como(token, post("/api/pedidos"), pedido("Calçados Sul", HOJE, "300", "10", "30"));

        String ultimos10Dias = "inicio=" + HOJE.minusDays(10) + "&fim=" + HOJE;
        como(token, get("/api/pedidos?" + ultimos10Dias))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.resumo.valorTotalVendas").value(500.0));
        // a busca filtra a lista; o resumo continua sendo do período inteiro
        como(token, get("/api/pedidos?busca=loja&" + ultimos10Dias))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].cliente").value("Loja Praia"))
                .andExpect(jsonPath("$.resumo.totalPedidos").value(2));
        como(token, get("/api/pedidos?busca=LOJA")).andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void camposInvalidosDao400ComMensagemPorCampo() throws Exception {
        como(token, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + marca + "\"},\"cliente\":\" \",\"quantPares\":0,"
                + "\"valorTotal\":0,\"comissaoPercentual\":101,\"valorComissao\":0}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.cliente").value("O cliente é obrigatório"))
                .andExpect(jsonPath("$.quantPares").value("A quantidade de pares deve ser maior que zero"))
                .andExpect(jsonPath("$.valorTotal").value("O valor total deve ser maior que zero"))
                .andExpect(jsonPath("$.comissaoPercentual").value("A comissão não pode passar de 100%"));

        String semLocal = pedido("Cliente", HOJE, "100", "5", "5").replace("\"estado\":\"CE\",\"cidade\":\"Fortaleza\",", "");
        como(token, post("/api/pedidos"), semLocal).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value("O estado é obrigatório"))
                .andExpect(jsonPath("$.cidade").value("A cidade é obrigatória"));

        como(token, post("/api/pedidos"), pedido("Cliente", HOJE.plusDays(1), "100", "5", "5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data").value("A data do pedido não pode ser futura"));

        como(token, post("/api/pedidos"), "{\"cliente\":").andExpect(status().isBadRequest())
                .andExpect(content().string("Dados inválidos: verifique os campos enviados"));

        como(token, get("/api/pedidos")).andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void recentesDevolveDe1A20MesmoComLimiteForaDaFaixa() throws Exception {
        for (int i = 1; i <= 21; i++) {
            como(token, post("/api/pedidos"), pedido("Cliente " + i, HOJE, "100", "10", "10")).andExpect(status().isOk());
        }
        como(token, get("/api/pedidos/recentes")).andExpect(jsonPath("$.length()").value(5));
        como(token, get("/api/pedidos/recentes?limit=0")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        como(token, get("/api/pedidos/recentes?limit=-3")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        como(token, get("/api/pedidos/recentes?limit=100000")).andExpect(jsonPath("$.length()").value(20));
    }

    @Test
    void clienteECondicaoDePagamentoTemTamanhoMaximo() throws Exception {
        String condicao = ",\"condicaoPagamento\":\"%s\"}";
        String noLimite = pedido("c".repeat(120), HOJE, "100", "5", "5").replaceFirst("}$", condicao.formatted("p".repeat(100)));
        como(token, post("/api/pedidos"), noLimite).andExpect(status().isOk());

        String acima = pedido("c".repeat(121), HOJE, "100", "5", "5").replaceFirst("}$", condicao.formatted("p".repeat(101)));
        como(token, post("/api/pedidos"), acima).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.cliente").value("O cliente deve ter no máximo 120 caracteres"))
                .andExpect(jsonPath("$.condicaoPagamento").value("A condição de pagamento deve ter no máximo 100 caracteres"));
    }

    @Test
    void dataDoFiltroForaDoFormatoDa400() throws Exception {
        como(token, get("/api/pedidos?inicio=31-12-2026")).andExpect(status().isBadRequest());
    }

    @Test
    void marcaInativaNaoRecebePedidoNovo() throws Exception {
        como(token, patch("/api/marcas/" + marca + "/inativar"))
                .andExpect(status().isOk());
        como(token, post("/api/pedidos"), pedido("Cliente", HOJE, "100", "5", "5")).andExpect(status().isConflict());
    }

    @Test
    void trocarOEmailMantemOAcessoAosPedidosAntigosSoParaODono() throws Exception {
        String id = ler(como(token, post("/api/pedidos"), pedido("Cliente", HOJE, "100", "5", "5")), "$.id");

        String novoToken = "Bearer " + como(token, put("/api/usuarios/me"), "{\"nomeCompleto\":\"Usuario Teste\",\"email\":\"novo@teste.com\",\"telefone\":\"11999999999\"}")
                .andExpect(status().isOk())
                .andReturn().getResponse().getCookie(CookiesAutenticacao.ACCESS).getValue();
        // outra pessoa cria conta com o e-mail que ficou livre: não pode herdar os pedidos
        String outro = cadastrarELogar("pedidos@teste.com");

        String editado = pedido("Editado", HOJE, "200", "5", "10");
        como(outro, get("/api/pedidos/" + id)).andExpect(status().isNotFound());
        como(outro, put("/api/pedidos/" + id), editado).andExpect(status().isNotFound());
        como(outro, delete("/api/pedidos/" + id)).andExpect(status().isNotFound());

        como(novoToken, get("/api/pedidos/" + id)).andExpect(status().isOk());
        como(novoToken, put("/api/pedidos/" + id), editado).andExpect(status().isOk());
        como(novoToken, delete("/api/pedidos/" + id)).andExpect(status().isNoContent());
    }

    private String pedido(String cliente, LocalDate data, String valorTotal, String percentual, String valorComissao) {
        return "{\"marca\":{\"id\":\"" + marca + "\"},\"cliente\":\"" + cliente + "\",\"quantPares\":10,"
                + "\"valorTotal\":" + valorTotal + ",\"comissaoPercentual\":" + percentual
                + ",\"valorComissao\":" + valorComissao + ",\"estado\":\"CE\",\"cidade\":\"Fortaleza\",\"data\":\"" + data + "\"}";
    }
}
