package com.rephub.controllers;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.rephub.ApiIntegracao;
import com.rephub.models.Pedido;
import com.rephub.models.StatusViagem;
import com.rephub.models.Viagem;

/** Viagens pela API: lucro a partir de pedidos e despesas, finalização, filtros e validações. */
class ViagensApiTest extends ApiIntegracao {

    private static final LocalDate HOJE = LocalDate.now();

    private String token;
    private String marca;

    @BeforeEach
    void preparar() throws Exception {
        token = cadastrarELogar("viagens@teste.com");
        marca = ler(como(token, post("/api/marcas"), "{\"nome\":\"Marca\"}"), "$.id");
    }

    @Test
    void lucroEComissaoDosPedidosMenosDespesas() throws Exception {
        String viagem = viagem("Sertão", HOJE);
        String pedido = pedido("2000", "5"); // comissão 100,00
        como(token, post("/api/viagens/" + viagem + "/pedidos"), "{\"pedidoIds\":[\"" + pedido + "\"]}")
                .andExpect(status().isOk());
        como(token, post("/api/viagens/" + viagem + "/despesas"), despesa("Hotel", "20.25")).andExpect(status().isCreated());
        String almoco = ler(como(token, post("/api/viagens/" + viagem + "/despesas"), despesa("Almoço", "10.25")), "$.id");

        como(token, get("/api/viagens/" + viagem))
                .andExpect(jsonPath("$.totalVendas").value(2000.0))
                .andExpect(jsonPath("$.totalComissao").value(100.0))
                .andExpect(jsonPath("$.totalDespesas").value(30.5))
                .andExpect(jsonPath("$.lucro").value(69.5))
                .andExpect(jsonPath("$.percentualLucro").value(69.5))
                .andExpect(jsonPath("$.resultadoFinanceiro").value(1969.5))
                .andExpect(jsonPath("$.quantidadePedidos").value(1))
                .andExpect(jsonPath("$.quantidadeDespesas").value(2));

        // editar e excluir despesa refazem os totais
        como(token, put("/api/viagens/" + viagem + "/despesas/" + almoco), despesa("Almoço", "130.25")).andExpect(status().isOk());
        como(token, get("/api/viagens/" + viagem))
                .andExpect(jsonPath("$.lucro").value(-50.5))
                .andExpect(jsonPath("$.percentualLucro").value(-50.5));
        como(token, delete("/api/viagens/" + viagem + "/despesas/" + almoco)).andExpect(status().isNoContent());
        como(token, get("/api/viagens/" + viagem + "/despesas"))
                .andExpect(jsonPath("$.totalDespesas").value(20.25))
                .andExpect(jsonPath("$.totalPorCategoria[0].categoriaNome").value("Hospedagem"));
    }

    @Test
    void pedidosDaViagemTrazemCidadeEEstado() throws Exception {
        String viagem = viagem("Sertão", HOJE);
        String comCidade = pedido("200", "10");
        Pedido antigo = mongoTemplate.findById(pedido("100", "10"), Pedido.class);
        antigo.setCidade(null); // pedidos antigos podem não ter local
        antigo.setEstado(null);
        antigo.setDataCadastro(antigo.getDataCadastro().minusDays(1)); // fica depois na lista
        mongoTemplate.save(antigo);
        como(token, post("/api/viagens/" + viagem + "/pedidos"),
                "{\"pedidoIds\":[\"" + comCidade + "\",\"" + antigo.getId() + "\"]}").andExpect(status().isOk());

        como(token, get("/api/viagens/" + viagem + "/pedidos")).andExpect(status().isOk())
                .andExpect(jsonPath("$.pedidos[0].cidade").value("Fortaleza"))
                .andExpect(jsonPath("$.pedidos[0].estado").value("CE"))
                .andExpect(jsonPath("$.pedidos[1].id").value(antigo.getId()))
                .andExpect(jsonPath("$.pedidos[1].cidade").isEmpty());

        como(cadastrarELogar("outro-cidade@teste.com"), get("/api/viagens/" + viagem + "/pedidos"))
                .andExpect(status().isNotFound());
    }

    @Test
    void cidadesDosPedidosEntramNoRoteiroSemRepetir() throws Exception {
        String viagem = ler(como(token, post("/api/viagens"), "{\"titulo\":\"Sertão\",\"dataInicio\":\"" + HOJE
                + "\",\"roteiro\":[\"Sobral - CE\",\"Axixa\"]}"), "$.id");
        String fortaleza = pedidoEm("Fortaleza", "CE");
        Thread.sleep(5); // a ordem segue a data do pedido
        String natal = pedidoEm("Natal", "RN");
        String ids = String.join("\",\"", natal, fortaleza, pedidoEm("FORTALEZA", "ce"), pedidoEm("sobral", "CE"), pedidoEm("Axixá", "MA"));
        como(token, post("/api/viagens/" + viagem + "/pedidos"), "{\"pedidoIds\":[\"" + ids + "\"]}").andExpect(status().isOk());

        Object esperado = List.of("Sobral - CE", "Axixa", "Fortaleza - CE", "Natal - RN");
        assertEquals(esperado, ler(como(token, get("/api/viagens/" + viagem)), "$.roteiro"));
        assertEquals(esperado, ler(como(token, get("/api/viagens")), "$[0].roteiro"));

        // o pedido sai da viagem: a parada que só existia por ele sai junto
        como(token, delete("/api/viagens/" + viagem + "/pedidos/" + natal)).andExpect(status().isOk());
        assertEquals(List.of("Sobral - CE", "Axixa", "Fortaleza - CE"),
                ler(como(token, get("/api/viagens/" + viagem)), "$.roteiro"));
    }

    @Test
    void pedidoNaoFicaEmDuasViagensEExcluidoSaiDaViagem() throws Exception {
        String primeira = viagem("Primeira", HOJE);
        String segunda = viagem("Segunda", HOJE);
        String pedido = pedido("500", "10");

        como(token, post("/api/viagens/" + primeira + "/pedidos"), "{\"pedidoIds\":[\"" + pedido + "\"]}").andExpect(status().isOk());
        como(token, post("/api/viagens/" + segunda + "/pedidos"), "{\"pedidoIds\":[\"" + pedido + "\"]}")
                .andExpect(status().isConflict());

        como(token, delete("/api/pedidos/" + pedido)).andExpect(status().isNoContent());
        como(token, get("/api/viagens/" + primeira)).andExpect(jsonPath("$.quantidadePedidos").value(0))
                .andExpect(jsonPath("$.totalComissao").value(0.0))
                .andExpect(jsonPath("$.percentualLucro").isEmpty());
    }

    @Test
    void viagemFinalizadaBloqueiaPedidosMasAceitaDespesas() throws Exception {
        String viagem = viagem("Litoral", HOJE);
        String pedido = pedido("100", "10");

        como(token, post("/api/viagens/" + viagem + "/finalizar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINALIZADA"))
                .andExpect(jsonPath("$.dataFinalizacao").isNotEmpty());
        como(token, post("/api/viagens/" + viagem + "/finalizar")).andExpect(status().isOk()); // idempotente

        como(token, post("/api/viagens/" + viagem + "/pedidos"), "{\"pedidoIds\":[\"" + pedido + "\"]}")
                .andExpect(status().isConflict());
        como(token, post("/api/viagens/" + viagem + "/despesas"), despesa("Pedágio", "12")).andExpect(status().isCreated());
    }

    @Test
    void viagemQueAindaNaoComecouNaoFinaliza() throws Exception {
        como(token, post("/api/viagens/" + viagem("Futura", HOJE.plusDays(3)) + "/finalizar"))
                .andExpect(status().isConflict());
    }

    @Test
    void filtraPorStatusEPeriodoDaMaisRecenteParaAMaisAntiga() throws Exception {
        viagem("Antiga", HOJE.minusDays(60));
        String recente = viagem("Recente", HOJE.minusDays(2));
        como(token, post("/api/viagens/" + recente + "/finalizar")).andExpect(status().isOk());
        viagem("Hoje", HOJE);

        como(token, get("/api/viagens")).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].titulo").value("Hoje"))
                .andExpect(jsonPath("$[2].titulo").value("Antiga"));
        como(token, get("/api/viagens?status=FINALIZADA")).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].titulo").value("Recente"));
        como(token, get("/api/viagens?status=QUALQUER")).andExpect(status().isBadRequest());
    }

    /** O período traz a viagem que aconteceu em algum dia dele, e não só a que começou nele. */
    @Test
    void periodoTrazViagemQueComecouAntesEAindaEstavaAcontecendo() throws Exception {
        viagem("Duas semanas", HOJE.minusDays(10)); // em andamento
        viagem("Futura", HOJE.plusDays(20));
        finalizadaEm(viagem("Terminou no período", HOJE.minusDays(20)), HOJE.minusDays(6));
        finalizadaEm(viagem("Terminou antes", HOJE.minusDays(20)), HOJE.minusDays(7));

        String periodo = "/api/viagens?inicio=" + HOJE.minusDays(6) + "&fim=" + HOJE;
        como(token, get(periodo)).andExpect(jsonPath("$[*].titulo").value(contains("Duas semanas", "Terminou no período")));
        como(token, get(periodo + "&status=EM_ANDAMENTO")).andExpect(jsonPath("$[*].titulo").value(contains("Duas semanas")));
        // Antes de ela começar, não aparece
        como(token, get("/api/viagens?inicio=" + HOJE.minusDays(19) + "&fim=" + HOJE.minusDays(11)))
                .andExpect(jsonPath("$[*].titulo").value(containsInAnyOrder("Terminou no período", "Terminou antes")));

        String outro = cadastrarELogar("outro-periodo@teste.com");
        como(outro, get(periodo)).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void despesasPorCategoriaSomamAsViagensDaListaDoPeriodo() throws Exception {
        String outubro = viagem("Outubro", LocalDate.of(2026, 10, 20)); // terminou em novembro: entra inteira
        finalizadaEm(outubro, LocalDate.of(2026, 11, 2));
        String novembro = viagem("Novembro", LocalDate.of(2026, 11, 10));
        String antiga = viagem("Antiga", LocalDate.of(2026, 9, 1));
        finalizadaEm(antiga, LocalDate.of(2026, 9, 5));
        String outro = cadastrarELogar("despesas-outro@teste.com");
        String alheia = ler(como(outro, post("/api/viagens"), "{\"titulo\":\"Alheia\",\"dataInicio\":\"2026-11-10\"}"), "$.id");
        como(token, post("/api/viagens/" + outubro + "/despesas"), despesa("Hotel", "20.25")).andExpect(status().isCreated());
        como(token, post("/api/viagens/" + novembro + "/despesas"), despesa("Hotel", "10")).andExpect(status().isCreated());
        como(token, post("/api/viagens/" + novembro + "/despesas"), despesa("Almoço", "90.75").replace("HOSPEDAGEM", "ALIMENTACAO"))
                .andExpect(status().isCreated());
        como(token, post("/api/viagens/" + antiga + "/despesas"), despesa("Hotel", "500")).andExpect(status().isCreated());
        como(outro, post("/api/viagens/" + alheia + "/despesas"), despesa("Hotel", "700")).andExpect(status().isCreated());

        como(token, get("/api/relatorios/viagens/despesas?inicio=2026-11-01&fim=2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDespesas").value(121.0))
                .andExpect(jsonPath("$.grupos[*].nome", contains("Alimentação", "Hospedagem")))
                .andExpect(jsonPath("$.grupos[*].total", contains(90.75, 30.25)));
        como(token, get("/api/relatorios/viagens/despesas")).andExpect(jsonPath("$.totalDespesas").value(621.0));
        como(token, get("/api/relatorios/viagens/despesas?inicio=2025-01-01&fim=2025-01-31"))
                .andExpect(jsonPath("$.grupos").isEmpty());
    }

    @Test
    void camposInvalidosDao400ComMensagemPorCampo() throws Exception {
        como(token, post("/api/viagens"), "{\"titulo\":\" \"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.titulo").value("O título é obrigatório"))
                .andExpect(jsonPath("$.dataInicio").value("A data de início é obrigatória"));

        String viagem = viagem("Válida", HOJE);
        como(token, post("/api/viagens/" + viagem + "/despesas"),
                "{\"categoria\":\"ALIMENTACAO\",\"descricao\":\"\",\"valor\":0,\"data\":\"" + HOJE.plusDays(1)
                        + "\",\"formaPagamento\":\"PIX\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.descricao").value("A descrição é obrigatória"))
                .andExpect(jsonPath("$.valor").value("O valor deve ser maior que zero"))
                .andExpect(jsonPath("$.data").value("A data da despesa não pode ser futura"));
        como(token, post("/api/viagens/" + viagem + "/despesas"), despesa("Ok", "10.999"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valor").value("O valor deve ter no máximo 2 casas decimais"));
        como(token, post("/api/viagens/" + viagem + "/despesas"), despesa("Ok", "10").replace("HOSPEDAGEM", "INEXISTENTE"))
                .andExpect(status().isNotFound());
    }

    @Test
    void disponiveisExcluiPedidosDeQualquerViagemDoUsuarioEOrdenaDoMaisRecente() throws Exception {
        String atual = viagem("Atual", HOJE);
        String outra = viagem("Outra", HOJE);
        String antigo = pedido("100", "10");
        Thread.sleep(5); // datas distintas no Mongo (precisão de milissegundos)
        String associado = pedido("200", "10");
        Thread.sleep(5);
        String recente = pedido("300", "10");
        como(token, post("/api/viagens/" + outra + "/pedidos"), "{\"pedidoIds\":[\"" + associado + "\"]}")
                .andExpect(status().isOk());

        como(token, get("/api/viagens/" + atual + "/pedidos-disponiveis"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(recente))
                .andExpect(jsonPath("$[1].id").value(antigo))
                .andExpect(jsonPath("$[0].cliente").value("Cliente"))
                .andExpect(jsonPath("$[0].marcaNome").value("Marca"))
                .andExpect(jsonPath("$[0].cidade").value("Fortaleza"))
                .andExpect(jsonPath("$[0].quantPares").value(10))
                .andExpect(jsonPath("$[0].valorTotal").value(300.0))
                .andExpect(jsonPath("$[0].valorComissao").value(30.0))
                .andExpect(jsonPath("$[0].dataCadastro").isNotEmpty());
    }

    @Test
    void disponiveisNaoMostraPedidosDeOutroUsuario() throws Exception {
        String atual = viagem("Atual", HOJE);
        String meu = pedido("100", "10");
        String outroToken = cadastrarELogar("outro-viagens@teste.com");
        String outraMarca = ler(como(outroToken, post("/api/marcas"), "{\"nome\":\"Outra\"}"), "$.id");
        como(outroToken, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + outraMarca + "\"},\"cliente\":\"X\","
                + "\"quantPares\":1,\"valorTotal\":50,\"comissaoPercentual\":5,\"valorComissao\":0,\"estado\":\"CE\",\"cidade\":\"Fortaleza\"}")
                .andExpect(status().is2xxSuccessful());

        como(token, get("/api/viagens/" + atual + "/pedidos-disponiveis"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(meu));
    }

    @Test
    void disponiveisTrazOs200MaisRecentesEABuscaAlcancaOsAntigos() throws Exception {
        String atual = viagem("Atual", HOJE);
        Pedido modelo = mongoTemplate.findById(pedido("100", "10"), Pedido.class);
        List<Pedido> antigos = new ArrayList<>();
        for (int i = 1; i <= 200; i++) {
            Pedido p = new Pedido();
            p.setUsuario(modelo.getUsuario());
            p.setMarca(modelo.getMarca());
            p.setCliente(i == 200 ? "Loja (Sul)" : "Antigo");
            p.setCidade(i == 200 ? "Natal" : "Recife");
            p.setEstado(i == 200 ? "RN" : "PE");
            p.setValorTotal(10.0);
            p.setValorComissao(1.0);
            p.setDataCadastro(modelo.getDataCadastro().minusDays(i));
            antigos.add(p);
        }
        mongoTemplate.insertAll(antigos);
        String url = "/api/viagens/" + atual + "/pedidos-disponiveis";

        como(token, get(url)).andExpect(jsonPath("$.length()").value(200))
                .andExpect(jsonPath("$[0].id").value(modelo.getId()))
                .andExpect(jsonPath("$[?(@.cliente == 'Loja (Sul)')]").isEmpty());
        // o mais antigo ficou fora dos 200, mas a busca acha por cliente, cidade ou estado (texto literal, sem regex)
        for (String termo : List.of("loja (s", " NATAL ", "rn")) {
            como(token, get(url).param("busca", termo)).andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].cliente").value("Loja (Sul)"));
        }
        como(token, get(url).param("busca", "marca")).andExpect(jsonPath("$.length()").value(200));
        como(token, get(url).param("busca", ".*")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void viagemSemPedidosMostraTodos() throws Exception {
        String atual = viagem("Atual", HOJE);
        pedido("100", "10");
        pedido("200", "10");

        como(token, get("/api/viagens/" + atual + "/pedidos-disponiveis")).andExpect(jsonPath("$.length()").value(2));
    }

    private void finalizadaEm(String id, LocalDate dia) {
        Viagem v = mongoTemplate.findById(id, Viagem.class);
        v.setStatus(StatusViagem.FINALIZADA);
        v.setDataFinalizacao(dia.atTime(18, 0));
        mongoTemplate.save(v);
    }

    private String viagem(String titulo, LocalDate inicio) throws Exception {
        return ler(como(token, post("/api/viagens"), "{\"titulo\":\"" + titulo + "\",\"dataInicio\":\"" + inicio + "\"}"), "$.id");
    }

    private String pedidoEm(String cidade, String estado) throws Exception {
        String id = pedido("100", "10");
        Pedido p = mongoTemplate.findById(id, Pedido.class);
        p.setCidade(cidade);
        p.setEstado(estado);
        mongoTemplate.save(p);
        return id;
    }

    private String pedido(String valorTotal, String percentual) throws Exception {
        return ler(como(token, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + marca + "\"},\"cliente\":\"Cliente\","
                + "\"quantPares\":10,\"valorTotal\":" + valorTotal + ",\"comissaoPercentual\":" + percentual
                + ",\"valorComissao\":0,\"estado\":\"CE\",\"cidade\":\"Fortaleza\",\"data\":\"" + HOJE + "\"}"), "$.id");
    }

    private static String despesa(String descricao, String valor) {
        return "{\"categoria\":\"HOSPEDAGEM\",\"descricao\":\"" + descricao + "\",\"valor\":" + valor
                + ",\"data\":\"" + HOJE + "\",\"formaPagamento\":\"PIX\"}";
    }
}
