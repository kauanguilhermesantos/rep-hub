package com.rephub.controllers;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import com.rephub.ApiIntegracao;

/** GET /api/relatorios/serie: pedidos do usuário somados por dia, mês ou ano. */
class SerieRelatorioApiTest extends ApiIntegracao {

    private String token;
    private String marca;

    @BeforeEach
    void preparar() throws Exception {
        token = cadastrarELogar("serie@teste.com");
        marca = criarMarca(token);
    }

    @Test
    void diasSemPedidoVemZerados() throws Exception {
        criarPedido(token, marca, "2026-11-01", 1000, null);
        criarPedido(token, marca, "2026-11-03", 500, null);
        criarPedido(token, marca, "2026-11-04", 700, null); // fora da janela

        serie("granularidade=DIA&inicio=2026-11-01&fim=2026-11-03")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].periodo").value("2026-11-01"))
                .andExpect(jsonPath("$[0].totalPedidos").value(1))
                .andExpect(jsonPath("$[0].valorTotalVendas").value(1000.0))
                .andExpect(jsonPath("$[0].valorTotalComissao").value(100.0))
                .andExpect(jsonPath("$[1].periodo").value("2026-11-02"))
                .andExpect(jsonPath("$[1].totalPedidos").value(0))
                .andExpect(jsonPath("$[1].valorTotalVendas").value(0.0))
                .andExpect(jsonPath("$[2].valorTotalVendas").value(500.0));
    }

    @Test
    void somaPedidosComESemPreposto() throws Exception {
        criarPedido(token, marca, "2026-11-01", 1000, criarPreposto(token, "Ana"));
        criarPedido(token, marca, "2026-11-20", 500, null);

        serie("granularidade=MES&inicio=2026-11-01&fim=2026-11-30")
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].periodo").value("2026-11"))
                .andExpect(jsonPath("$[0].totalPedidos").value(2))
                .andExpect(jsonPath("$[0].valorTotalVendas").value(1500.0))
                .andExpect(jsonPath("$[0].valorTotalComissao").value(150.0))
                .andExpect(jsonPath("$[0].valorTotalComissaoPreposto").value(30.0));
    }

    @Test
    void comPrepostoSoOsDele() throws Exception {
        String ana = criarPreposto(token, "Ana");
        criarPedido(token, marca, "2026-11-01", 1000, ana);
        criarPedido(token, marca, "2026-11-01", 500, null);
        criarPedido(token, marca, "2026-11-01", 200, criarPreposto(token, "Bia"));

        serie("granularidade=DIA&inicio=2026-11-01&fim=2026-11-01&prepostoId=" + ana)
                .andExpect(jsonPath("$[0].totalPedidos").value(1))
                .andExpect(jsonPath("$[0].valorTotalVendas").value(1000.0));
    }

    @Test
    void naoMisturaUsuarios() throws Exception {
        String outro = cadastrarELogar("serie-outro@teste.com");
        criarPedido(outro, criarMarca(outro), "2026-11-01", 9000, null);
        criarPedido(token, marca, "2026-11-01", 100, null);

        serie("granularidade=DIA&inicio=2026-11-01&fim=2026-11-01")
                .andExpect(jsonPath("$[0].totalPedidos").value(1))
                .andExpect(jsonPath("$[0].valorTotalVendas").value(100.0));
        serie("granularidade=DIA&inicio=2026-11-01&fim=2026-11-01&prepostoId=" + criarPreposto(outro, "Dele"))
                .andExpect(status().isNotFound());
    }

    @Test
    void anoSemDatasComecaNoPrimeiroPedido() throws Exception {
        serie("granularidade=ANO").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        criarPedido(token, marca, "2024-05-10", 100, null);
        criarPedido(token, marca, "2026-11-01", 300, null);

        serie("granularidade=ANO")
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].periodo").value("2024"))
                .andExpect(jsonPath("$[1].totalPedidos").value(0))
                .andExpect(jsonPath("$[2].valorTotalVendas").value(300.0));
    }

    @Test
    void recusaPeriodoGrandeDemais() throws Exception {
        serie("granularidade=DIA&inicio=2026-01-01&fim=2026-04-10").andExpect(status().isOk()); // 100 dias
        serie("granularidade=DIA&inicio=2026-01-01&fim=2026-04-11").andExpect(status().isBadRequest());
        serie("granularidade=MES&inicio=2017-01-01&fim=2026-12-31").andExpect(status().isOk()); // 120 meses
        serie("granularidade=MES&inicio=2016-12-31&fim=2026-12-31").andExpect(status().isBadRequest());
        serie("granularidade=DIA").andExpect(status().isBadRequest());
        serie("granularidade=MES").andExpect(status().isBadRequest());
        serie("granularidade=ANO&inicio=2026-01-01").andExpect(status().isBadRequest());
        serie("granularidade=DIA&inicio=2026-11-02&fim=2026-11-01").andExpect(status().isBadRequest());
    }

    private ResultActions serie(String filtro) throws Exception {
        return como(token, get("/api/relatorios/serie?" + filtro));
    }

    private String criarMarca(String dono) throws Exception {
        return ler(como(dono, post("/api/marcas"), "{\"nome\":\"Marca\"}"), "$.id");
    }

    private String criarPreposto(String dono, String nome) throws Exception {
        return ler(como(dono, post("/api/prepostos"), "{\"nome\":\"" + nome + "\",\"dataInicio\":\"2024-01-01\"}"), "$.id");
    }

    // Comissão do representante de 10%; a do preposto, quando há, de 3%
    private void criarPedido(String dono, String marcaId, String data, int valor, String prepostoId) throws Exception {
        String preposto = prepostoId == null ? ""
                : ",\"prepostoId\":\"" + prepostoId + "\",\"comissaoPrepostoPercentual\":3";
        como(dono, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + marcaId + "\"},\"cliente\":\"Cliente\","
                + "\"quantPares\":10,\"valorTotal\":" + valor + ",\"comissaoPercentual\":10,\"valorComissao\":0,"
                + "\"estado\":\"CE\",\"cidade\":\"Fortaleza\",\"data\":\"" + data + "\"" + preposto + "}")
                .andExpect(status().isOk());
    }
}
