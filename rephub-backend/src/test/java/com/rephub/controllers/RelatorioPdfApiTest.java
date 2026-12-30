package com.rephub.controllers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.stream.IntStream;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import com.rephub.ApiIntegracao;
import com.rephub.pdf.TextoPdf;

/** Relatórios em PDF: os números e os filtros precisam ser os da tela. */
class RelatorioPdfApiTest extends ApiIntegracao {

    private static final String NOVEMBRO = "periodo=mes&inicio=2026-11-01&fim=2026-11-30";

    private String token;
    private String aurora;

    @BeforeEach
    void preparar() throws Exception {
        token = cadastrarELogar("pdf@teste.com");
        aurora = marca(token, "Aurora");
    }

    // ---------------------------------------------------------------- marcas

    @Test
    void marcasComOsTotaisDaTela() throws Exception {
        String trilha = marca(token, "Trilha");
        pedido(token, aurora, "2026-11-01", 1000.55, null);
        pedido(token, aurora, "2026-11-30", 2000, null);
        pedido(token, trilha, "2026-11-10", 500, null);
        pedido(token, trilha, "2026-12-01", 7777, null); // fora do período

        String pdf = texto(marcas(NOVEMBRO)
                .andExpect(content().contentType("application/pdf"))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"relatorio-marcas-2026-11.pdf\""))
                .andExpect(header().string("Cache-Control", "no-store")));

        ResultActions tela = como(token, get("/api/relatorios?inicio=2026-11-01&fim=2026-11-30"));
        assertThat(TextoPdf.valor(RelatorioPdfApiTest.<Number>ler(tela, "$.valorTotalVendas"))).isEqualTo("R$ 3.500,55");
        assertThat(TextoPdf.valor(RelatorioPdfApiTest.<Number>ler(tela, "$.valorTotalComissao"))).isEqualTo("R$ 350,06");
        assertThat(pdf).contains("Vendas por marca", "Novembro de 2026", "Usuario Teste", "R$ 3.500,55", "R$ 350,06",
                        "Qual marca mais rendeu", "Qual marca paga melhor", "Comissão mês a mês", "Total 3 30 R$ 3.500,55")
                .doesNotContain("7.777");
        assertThat(pdf.indexOf("Aurora")).isLessThan(pdf.indexOf("Trilha")); // da maior para a menor comissão
    }

    @Test
    void marcasComparaComOPeriodoAnterior() throws Exception {
        pedido(token, aurora, "2026-11-10", 1230, null);
        assertThat(texto(marcas(NOVEMBRO))).contains("Sem período anterior").doesNotContain("%  vs.", "vs. outubro");

        pedido(token, aurora, "2026-10-31", 1000, null);
        assertThat(texto(marcas(NOVEMBRO))).contains("+23% vs. outubro", "Outubro de 2026")
                .doesNotContain("Sem período anterior");
    }

    @Test
    void marcasFiltradasPorUma() throws Exception {
        String trilha = marca(token, "Trilha");
        pedido(token, aurora, "2026-11-10", 1000, null);
        pedido(token, trilha, "2026-11-10", 500, null);

        assertThat(texto(marcas(NOVEMBRO + "&marcaId=" + trilha)))
                .contains("Trilha", "R$ 500,00", "R$ 50,00")
                .doesNotContain("Aurora", "R$ 1.500,00", "Qual marca", "Comissão mês a mês");
    }

    @Test
    void marcaExcluidaOuDeOutroUsuario() throws Exception {
        pedido(token, aurora, "2026-11-10", 1000, null);
        como(token, delete("/api/marcas/" + aurora)).andExpect(status().is2xxSuccessful());
        assertThat(texto(marcas(NOVEMBRO + "&marcaId=" + aurora))).contains("Aurora", "R$ 1.000,00");
        assertThat(texto(marcas(NOVEMBRO + "&marcaId=sem-marca"))).contains("Nenhum dado no período");

        String outro = cadastrarELogar("pdf-outro@teste.com");
        String dele = marca(outro, "Marca Secreta");
        pedido(outro, dele, "2026-11-10", 9000, null);
        marcas(NOVEMBRO + "&marcaId=" + dele).andExpect(status().isNotFound());
        assertThat(texto(marcas(NOVEMBRO))).doesNotContain("Marca Secreta", "9.000");
    }

    @Test
    void marcasSemPedidos() throws Exception {
        assertThat(texto(marcas(NOVEMBRO))).contains("Nenhum dado no período", "R$ 0,00").doesNotContain("Qual marca");
        assertThat(texto(marcas("periodo=tudo"))).contains("Todo o histórico", "Nenhum dado no período");
    }

    @Test
    void todosOsPeriodosDaTelaSaem() throws Exception {
        pedido(token, aurora, "2024-05-10", 1000, null);
        pedido(token, aurora, "2026-11-28", 1000, null);
        for (String filtro : new String[] {"periodo=7d&inicio=2026-11-24&fim=2026-11-30", "periodo=30d&inicio=2026-11-01&fim=2026-11-30",
                "periodo=90d&inicio=2026-09-02&fim=2026-11-30", "periodo=ano&inicio=2026-01-01&fim=2026-11-30",
                "periodo=datas&inicio=2024-01-01&fim=2026-11-30", "periodo=tudo"}) {
            assertThat(texto(marcas(filtro))).as(filtro).contains("Comissão ", "Aurora", "R$ 100,00");
        }
        assertThat(texto(marcas("periodo=tudo"))).contains("Comissão ano a ano", "2024", "R$ 2.000,00");
    }

    @Test
    void recusaPedidoInvalido() throws Exception {
        marcas("periodo=mes&inicio=2026-11-01").andExpect(status().isBadRequest());
        marcas("periodo=trimestre&inicio=2026-11-01&fim=2026-11-30").andExpect(status().isBadRequest());
        marcas("periodo=datas&inicio=0001-01-01&fim=2026-11-30").andExpect(status().isBadRequest());
        marcas("periodo=datas&inicio=31-12-2026&fim=2026-11-30").andExpect(status().isBadRequest());
        mvc.perform(get("/api/relatorios/marcas/pdf?" + NOVEMBRO)).andExpect(status().isUnauthorized());
    }

    // ---------------------------------------------------------------- prepostos

    @Test
    void prepostosComOsTotaisDaTela() throws Exception {
        String ana = preposto(token, "Ana");
        String rui = preposto(token, "Rui");
        pedido(token, aurora, "2026-11-10", 1000, ana);
        pedido(token, aurora, "2026-11-12", 2000, rui);
        pedido(token, aurora, "2026-11-13", 7000, null); // sem preposto não entra
        como(token, post("/api/prepostos/" + rui + "/inativar")).andExpect(status().is2xxSuccessful());

        String pdf = texto(prepostos(NOVEMBRO)
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"relatorio-prepostos-2026-11.pdf\"")));

        ResultActions tela = como(token, get("/api/relatorios/prepostos?inicio=2026-11-01&fim=2026-11-30"));
        assertThat(TextoPdf.valor(RelatorioPdfApiTest.<Number>ler(tela, "$.total.valorTotalComissaoPreposto"))).isEqualTo("R$ 90,00");
        assertThat(pdf).contains("Fechamento por preposto", "Quem ganhou mais comissão", "Pedidos do período", "Comissão total", "1/12",
                        "Rui (inativo)", "R$ 3.000,00", "R$ 90,00", "R$ 7,50", "3,00%", "2 pedidos")
                .doesNotContain("7.000", "2026-11-13");
        String fechamento = pdf.substring(pdf.indexOf("Fechamento por preposto"));
        assertThat(fechamento.indexOf("Rui")).isLessThan(fechamento.indexOf("Ana"));
    }

    @Test
    void umPrepostoSoComOsPedidosDele() throws Exception {
        String ana = preposto(token, "Ana Paula");
        String rui = preposto(token, "Rui");
        for (int dia = 11; dia <= 21; dia++) {
            pedido(token, aurora, "2026-11-" + dia, 100, ana);
        }
        pedido(token, aurora, "2026-11-25", 5000, rui);

        assertThat(texto(prepostos(NOVEMBRO + "&prepostoId=" + ana)))
                .contains("Ana Paula", "Fechamento do preposto · Novembro de 2026", "Cliente 2026-11-11", "Cliente 2026-11-21",
                        "11 pedidos", "R$ 1.100,00", "R$ 33,00", "Marcas vendidas")
                // O PDF pode ser entregue ao preposto: a comissão do representante e o 1/12 não aparecem
                .doesNotContain("Comissão total", "R$ 110,00", "1/12", "R$ 2,75", "Rui", "5.000");
    }

    @Test
    void prepostoSemPedidosOuDeOutroUsuario() throws Exception {
        String ana = preposto(token, "Ana");
        assertThat(texto(prepostos(NOVEMBRO + "&prepostoId=" + ana))).contains("Ana", "Nenhum dado no período");
        assertThat(texto(prepostos(NOVEMBRO))).contains("Nenhum dado no período");

        String outro = cadastrarELogar("pdf-outro@teste.com");
        prepostos(NOVEMBRO + "&prepostoId=" + preposto(outro, "Dele")).andExpect(status().isNotFound());
    }

    // ---------------------------------------------------------------- viagem

    @Test
    void viagemComOsTotaisDaTela() throws Exception {
        String id = viagem(token, "Rota do Sertão", "2026-11-10", "Levar o mostruário");
        String pedido = pedido(token, aurora, "2026-11-11", 2000, null);
        como(token, post("/api/viagens/" + id + "/pedidos"), "{\"pedidoIds\":[\"" + pedido + "\"]}").andExpect(status().is2xxSuccessful());
        despesa(token, id, "50.40", "PIX");
        mongoTemplate.getCollection("despesas").updateMany(new Document(), new Document("$unset", new Document("formaPagamento", "")));
        despesa(token, id, "30.00", "CARTAO_CREDITO");

        String pdf = texto(pdfDaViagem(token, id)
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"relatorio-viagem-2026-11-10.pdf\"")));

        ResultActions tela = como(token, get("/api/viagens/" + id));
        assertThat(TextoPdf.valor(RelatorioPdfApiTest.<Number>ler(tela, "$.lucro"))).isEqualTo("R$ 119,60");
        assertThat(pdf).contains("Rota do Sertão", "Em andamento", "Levar o mostruário", "Fortaleza - CE", "R$ 119,60", "R$ 200,00",
                "R$ 80,40", "59,80%", "Alimentação", "Cartão de crédito", "Não informado", "Cliente 2026-11-11", "R$ 2.000,00");
    }

    @Test
    void viagemVaziaSoComDespesaOuDeOutroUsuario() throws Exception {
        String id = viagem(token, "Vazia", "2026-11-10", "");
        assertThat(texto(pdfDaViagem(token, id))).contains("Nenhum dado no período", "R$ 0,00").doesNotContain("Observações");

        despesa(token, id, "50.00", "PIX");
        assertThat(texto(pdfDaViagem(token, id))).contains("-R$ 50,00", "—", "Pix");

        pdfDaViagem(cadastrarELogar("pdf-outro@teste.com"), id).andExpect(status().isNotFound());
    }

    // ---------------------------------------------------------------- lucro por viagem

    @Test
    void lucroPorViagemComOsFiltrosDaTela() throws Exception {
        String sertao = viagem(token, "Rota do Sertão", "2026-11-10", "");
        String litoral = viagem(token, "Litoral", "2026-11-05", "");
        viagem(token, "Dezembro", "2026-12-05", "");
        String pedido = pedido(token, aurora, "2026-11-11", 2000, null);
        como(token, post("/api/viagens/" + sertao + "/pedidos"), "{\"pedidoIds\":[\"" + pedido + "\"]}").andExpect(status().is2xxSuccessful());
        despesa(token, sertao, "50.00", "PIX");
        despesa(token, litoral, "30.00", "PIX");
        String outro = cadastrarELogar("pdf-outro@teste.com");
        viagem(outro, "Viagem Secreta", "2026-11-10", "");

        assertThat(texto(viagens(NOVEMBRO)
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"relatorio-lucro-2026-11.pdf\""))))
                .contains("Lucro por viagem", "Qual viagem mais rendeu", "Rota do Sertão", "R$ 150,00", "75,00%", "Litoral", "-R$ 30,00",
                        "R$ 120,00", "60,00%", "1 de 2") // total: 120 / 200, e não a média das linhas
                .doesNotContain("Dezembro", "Viagem Secreta");
        assertThat(texto(viagens(NOVEMBRO + "&status=FINALIZADA"))).contains("Finalizadas", "Nenhum dado no período");
        viagens(NOVEMBRO + "&status=OUTRO").andExpect(status().isBadRequest());
    }

    // ---------------------------------------------------------------- volume

    @Test
    void umAnoDePedidos() throws Exception {
        String ana = preposto(token, "Ana");
        pedido(token, aurora, "2026-01-01", 100, ana);
        Document modelo = mongoTemplate.getCollection("pedidos").find().first();
        LocalDate dia = LocalDate.of(2026, 1, 1);
        mongoTemplate.getCollection("pedidos").insertMany(IntStream.range(1, 3000).mapToObj(i -> {
            Document copia = new Document(modelo);
            copia.remove("_id");
            return copia.append("cliente", "Loja número " + i)
                    .append("dataCadastro", dia.plusDays(i % 334).atTime(12, 0));
        }).toList());

        byte[] pdf = prepostos("periodo=ano&inicio=2026-01-01&fim=2026-11-30").andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        assertThat(pdf.length).isLessThan(5 * 1024 * 1024);
        assertThat(String.join(" ", TextoPdf.paginas(pdf))).contains("3.000 pedidos", "R$ 300.000,00", "R$ 9.000,00", "Loja número 2999");
    }

    // ---------------------------------------------------------------- apoio

    private ResultActions prepostos(String filtro) throws Exception {
        return como(token, get("/api/relatorios/prepostos/pdf?" + filtro));
    }

    private ResultActions pdfDaViagem(String dono, String id) throws Exception {
        return como(dono, get("/api/relatorios/viagens/" + id + "/pdf"));
    }

    private ResultActions viagens(String filtro) throws Exception {
        return como(token, get("/api/relatorios/viagens/pdf?" + filtro));
    }

    private String preposto(String dono, String nome) throws Exception {
        return ler(como(dono, post("/api/prepostos"), "{\"nome\":\"" + nome + "\",\"dataInicio\":\"2024-01-01\"}"), "$.id");
    }

    private String viagem(String dono, String titulo, String inicio, String observacoes) throws Exception {
        return ler(como(dono, post("/api/viagens"), "{\"titulo\":\"" + titulo + "\",\"dataInicio\":\"" + inicio
                + "\",\"observacoes\":\"" + observacoes + "\"}"), "$.id");
    }

    private void despesa(String dono, String viagemId, String valor, String forma) throws Exception {
        como(dono, post("/api/viagens/" + viagemId + "/despesas"), "{\"descricao\":\"Almoço\",\"valor\":" + valor
                + ",\"data\":\"2026-11-11\",\"categoria\":\"ALIMENTACAO\",\"formaPagamento\":\"" + forma + "\"}")
                .andExpect(status().is2xxSuccessful());
    }

    private ResultActions marcas(String filtro) throws Exception {
        return como(token, get("/api/relatorios/marcas/pdf?" + filtro));
    }

    private static String texto(ResultActions resposta) throws Exception {
        return String.join(" ", TextoPdf.paginas(
                resposta.andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray()));
    }

    private String marca(String dono, String nome) throws Exception {
        return ler(como(dono, post("/api/marcas"), "{\"nome\":\"" + nome + "\"}"), "$.id");
    }

    // Comissão do representante de 10%; a do preposto, quando há, de 3%
    private String pedido(String dono, String marcaId, String data, double valor, String prepostoId) throws Exception {
        String preposto = prepostoId == null ? ""
                : ",\"prepostoId\":\"" + prepostoId + "\",\"comissaoPrepostoPercentual\":3";
        return ler(como(dono, post("/api/pedidos"), "{\"marca\":{\"id\":\"" + marcaId + "\"},\"cliente\":\"Cliente " + data
                + "\",\"quantPares\":10,\"valorTotal\":" + valor + ",\"comissaoPercentual\":10,\"valorComissao\":0,"
                + "\"estado\":\"CE\",\"cidade\":\"Fortaleza\",\"data\":\"" + data + "\"" + preposto + "}"), "$.id");
    }
}
