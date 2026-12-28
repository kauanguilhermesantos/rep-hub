package com.rephub.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import com.rephub.ApiIntegracao;

/** Pagamentos de comissão ao preposto: saldo de todo o histórico, listas por período e quem pode ver. */
class PagamentosPrepostoApiTest extends ApiIntegracao {

    private String token;
    private String marca;
    private String ana;

    @BeforeEach
    void preparar() throws Exception {
        token = cadastrarELogar("pagamentos@teste.com");
        marca = ler(como(token, post("/api/marcas"), "{\"nome\":\"Marca\"}"), "$.id");
        ana = criarPreposto(token, "Ana");
    }

    @Test
    void acertoSomaTodoOHistoricoEVoltaAoExcluir() throws Exception {
        acerto(ana).andExpect(jsonPath("$.comissaoTotal").value(0.0)).andExpect(jsonPath("$.saldo").value(0.0))
                .andExpect(jsonPath("$.ultimoPagamento").isEmpty());

        // Preposto com 3%: 1000 -> 30,00 e 333,33 -> 10,00 (9,9999)
        criarPedido("2026-01-10", "1000", ana);
        criarPedido("2026-02-10", "333.33", ana);
        criarPedido("2026-02-10", "9000", criarPreposto(token, "Bia"));
        String primeiro = ler(pagar(ana, "10.10", "2026-01-15", "PIX"), "$.id");
        pagar(ana, "5.05", "2026-02-15", "DINHEIRO").andExpect(status().isCreated());

        acerto(ana).andExpect(jsonPath("$.comissaoTotal").value(40.0))
                .andExpect(jsonPath("$.totalPago").value(15.15))
                .andExpect(jsonPath("$.saldo").value(24.85))
                .andExpect(jsonPath("$.quantidadePagamentos").value(2))
                .andExpect(jsonPath("$.ultimoPagamento").value("2026-02-15"));

        como(token, delete("/api/prepostos/" + ana + "/pagamentos/" + primeiro)).andExpect(status().isNoContent());
        como(token, delete("/api/prepostos/" + ana + "/pagamentos/" + primeiro)).andExpect(status().isNotFound());
        acerto(ana).andExpect(jsonPath("$.saldo").value(34.95)).andExpect(jsonPath("$.quantidadePagamentos").value(1));
    }

    @Test
    void recusaValorAcimaDoSaldoEDatasForaDoPeriodoDoPreposto() throws Exception {
        criarPedido("2026-01-10", "1000", ana);

        pagar(ana, "30.01", "2026-01-15", "PIX").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valor").value("O valor não pode passar do que falta pagar (R$ 30,00)"));
        for (String valor : List.of("0", "-1", "1.001", "null")) {
            pagar(ana, valor, "2026-01-15", "PIX").andExpect(status().isBadRequest()).andExpect(jsonPath("$.valor").exists());
        }
        for (String data : List.of("2023-12-31", LocalDate.now().plusDays(1).toString())) {
            pagar(ana, "1", data, "PIX").andExpect(status().isBadRequest()).andExpect(jsonPath("$.data").exists());
        }
        pagar(ana, "1", "2026-01-15", "CARTAO_CREDITO").andExpect(status().isBadRequest()).andExpect(jsonPath("$.forma").exists());
        acerto(ana).andExpect(jsonPath("$.quantidadePagamentos").value(0));

        pagar(ana, "30", "2024-01-01", "OUTRO").andExpect(status().isCreated()); // tudo, no dia do início
        pagar(ana, "0.01", "2026-01-15", "PIX").andExpect(status().isBadRequest());
    }

    @Test
    void doisPagamentosAoMesmoTempoNaoPassamDoSaldo() throws Exception {
        criarPedido("2026-01-10", "1000", ana);

        List<Integer> respostas = IntStream.range(0, 4).parallel().mapToObj(i -> {
            try {
                return pagar(ana, "20", "2026-01-15", "PIX").andReturn().getResponse().getStatus();
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        }).toList();

        assertThat(respostas).containsOnlyOnce(201);
        acerto(ana).andExpect(jsonPath("$.saldo").value(10.0));
    }

    @Test
    void saldoFicaNegativoQuandoUmPedidoPagoEExcluido() throws Exception {
        String pedido = criarPedido("2026-01-10", "1000", ana);
        criarPedido("2026-01-11", "100", ana);
        pagar(ana, "33", "2026-01-15", "PIX").andExpect(status().isCreated());

        como(token, delete("/api/pedidos/" + pedido)).andExpect(status().isNoContent());

        acerto(ana).andExpect(jsonPath("$.saldo").value(-30.0));
        pagar(ana, "1", "2026-01-16", "PIX").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valor").value("Não há comissão a pagar"));
    }

    @Test
    void editaRespeitandoOSaldoSemContarOProprioPagamento() throws Exception {
        String pedido = criarPedido("2026-01-10", "1000", ana);
        criarPedido("2026-01-11", "100", ana);
        pagar(ana, "13", "2026-01-15", "PIX");
        String id = ler(pagar(ana, "10", "2026-01-15", "PIX"), "$.id"); // ganhou 33, recebeu 23

        editar(id, "20.01", "2026-01-15", "PIX").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valor").value("O valor não pode passar de R$ 20,00"));
        editar(id, "5", "2023-12-31", "PIX").andExpect(status().isBadRequest()).andExpect(jsonPath("$.data").exists());
        editar(id, "5", "2026-01-15", "CARTAO_DEBITO").andExpect(status().isBadRequest()).andExpect(jsonPath("$.forma").exists());
        editar(id, "20", "2026-01-20", "DINHEIRO").andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.valor").value(20.0))
                .andExpect(jsonPath("$.data").value("2026-01-20"))
                .andExpect(jsonPath("$.forma").value("DINHEIRO"));
        acerto(ana).andExpect(jsonPath("$.saldo").value(0.0)).andExpect(jsonPath("$.quantidadePagamentos").value(2));

        // Pago a mais: dá para manter ou diminuir o valor, nunca aumentar
        como(token, delete("/api/pedidos/" + pedido)).andExpect(status().isNoContent());
        editar(id, "20.01", "2026-01-20", "PIX").andExpect(status().isBadRequest());
        editar(id, "20", "2026-01-21", "PIX").andExpect(status().isOk());
        editar(id, "1", "2026-01-21", "PIX").andExpect(status().isOk());
        acerto(ana).andExpect(jsonPath("$.saldo").value(-11.0));

        editar("inexistente", "1", "2026-01-21", "PIX").andExpect(status().isNotFound());
    }

    @Test
    void listaPaginaESomaSoOPeriodo() throws Exception {
        criarPedido("2026-01-10", "10000", ana);
        criarPedido("2026-02-10", "2000", ana);
        pagar(ana, "10", "2026-01-15", "PIX");
        pagar(ana, "20", "2026-02-01", "PIX");
        pagar(ana, "30", "2026-02-28", "DINHEIRO");

        como(token, get("/api/prepostos/" + ana + "/pagamentos?inicio=2026-02-01&fim=2026-02-28&size=1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].data").value("2026-02-28"))
                .andExpect(jsonPath("$.content[0].forma").value("DINHEIRO"))
                .andExpect(jsonPath("$.content[0].observacao").value("parte"))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.totalPago").value(50.0));
        como(token, get("/api/prepostos/" + ana + "/pagamentos")).andExpect(jsonPath("$.totalPago").value(60.0));
        como(token, get("/api/prepostos/" + ana + "/pagamentos?inicio=2026-02-01")).andExpect(status().isBadRequest());

        // O histórico de pedidos e o resumo aceitam o mesmo período
        como(token, get("/api/prepostos/" + ana + "/pedidos?inicio=2026-02-01&fim=2026-02-28"))
                .andExpect(jsonPath("$.totalElements").value(1));
        como(token, get("/api/prepostos/" + ana + "/resumo?inicio=2026-02-01&fim=2026-02-28"))
                .andExpect(jsonPath("$.totalPedidos").value(1))
                .andExpect(jsonPath("$.valorTotalComissaoPreposto").value(60.0));
    }

    @Test
    void listaDePrepostosTrazOSaldoSoQuandoPedido() throws Exception {
        criarPreposto(token, "Bia");
        criarPedido("2026-01-10", "1000", ana);
        pagar(ana, "12", "2026-01-15", "PIX");

        como(token, get("/api/prepostos?comSaldo=true"))
                .andExpect(jsonPath("$.content[0].saldo").value(18.0))
                .andExpect(jsonPath("$.content[1].saldo").value(0.0));
        como(token, get("/api/prepostos")).andExpect(jsonPath("$.content[0].saldo").isEmpty());
    }

    @Test
    void prepostoDeOutroUsuarioDa404() throws Exception {
        criarPedido("2026-01-10", "1000", ana);
        String pagamento = ler(pagar(ana, "10", "2026-01-15", "PIX"), "$.id");
        String outro = cadastrarELogar("pagamentos-outro@teste.com");
        String dele = criarPreposto(outro, "Dele");
        String url = "/api/prepostos/" + ana;

        como(outro, get(url + "/acerto")).andExpect(status().isNotFound());
        como(outro, get(url + "/pagamentos")).andExpect(status().isNotFound());
        como(outro, post(url + "/pagamentos"), corpo("1", "2026-01-15", "PIX")).andExpect(status().isNotFound());
        como(outro, put(url + "/pagamentos/" + pagamento), corpo("1", "2026-01-15", "PIX")).andExpect(status().isNotFound());
        como(outro, put("/api/prepostos/" + dele + "/pagamentos/" + pagamento), corpo("1", "2026-01-15", "PIX"))
                .andExpect(status().isNotFound());
        como(outro, delete(url + "/pagamentos/" + pagamento)).andExpect(status().isNotFound());
        como(outro, delete("/api/prepostos/" + dele + "/pagamentos/" + pagamento)).andExpect(status().isNotFound());
        acerto(ana).andExpect(jsonPath("$.quantidadePagamentos").value(1));
    }

    private ResultActions acerto(String preposto) throws Exception {
        return como(token, get("/api/prepostos/" + preposto + "/acerto")).andExpect(status().isOk());
    }

    private ResultActions pagar(String preposto, String valor, String data, String forma) throws Exception {
        return como(token, post("/api/prepostos/" + preposto + "/pagamentos"), corpo(valor, data, forma));
    }

    private ResultActions editar(String id, String valor, String data, String forma) throws Exception {
        return como(token, put("/api/prepostos/" + ana + "/pagamentos/" + id), corpo(valor, data, forma));
    }

    private static String corpo(String valor, String data, String forma) {
        return "{\"valor\":" + valor + ",\"data\":\"" + data + "\",\"forma\":\"" + forma + "\",\"observacao\":\" parte \"}";
    }

    private String criarPreposto(String dono, String nome) throws Exception {
        return ler(como(dono, post("/api/prepostos"), "{\"nome\":\"" + nome + "\",\"dataInicio\":\"2024-01-01\"}"), "$.id");
    }

    private String criarPedido(String data, String valor, String preposto) throws Exception {
        return ler(como(token, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + marca + "\"},\"cliente\":\"Cliente\","
                + "\"quantPares\":10,\"valorTotal\":" + valor + ",\"comissaoPercentual\":10,\"valorComissao\":0,"
                + "\"estado\":\"CE\",\"cidade\":\"Fortaleza\",\"data\":\"" + data + "\",\"prepostoId\":\"" + preposto
                + "\",\"comissaoPrepostoPercentual\":3}"), "$.id");
    }
}
