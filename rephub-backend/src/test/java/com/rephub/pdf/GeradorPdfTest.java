package com.rephub.pdf;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTimeout;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;
import org.openpdf.text.pdf.PdfReader;

import com.rephub.pdf.RelatorioPdf.Barra;
import com.rephub.pdf.RelatorioPdf.Bloco;
import com.rephub.pdf.RelatorioPdf.Campo;
import com.rephub.pdf.RelatorioPdf.Coluna;
import com.rephub.pdf.RelatorioPdf.Colunas;
import com.rephub.pdf.RelatorioPdf.Indicador;
import com.rephub.pdf.RelatorioPdf.Item;
import com.rephub.pdf.RelatorioPdf.Ranking;
import com.rephub.pdf.RelatorioPdf.Tabela;

class GeradorPdfTest {

    private static final LocalDateTime GERADO_EM = LocalDateTime.of(2026, 11, 30, 18, 42);
    private static final List<Coluna> COLUNAS = List.of(Coluna.nome("Marca", 70), Coluna.numero("Comissão", 30));

    private final GeradorPdf gerador = new GeradorPdf();

    @Test
    void cabecalhoERodape() throws Exception {
        byte[] pdf = gerar(tabela(1));

        try (PdfReader leitor = new PdfReader(pdf)) {
            assertThat(leitor.getPageSize(1).getWidth()).isBetween(594f, 596f);
            assertThat(leitor.getPageSize(1).getHeight()).isBetween(841f, 843f);
        }
        assertThat(textos(pdf)).singleElement().asString()
                .contains("Vendas por marca", "Novembro de 2026", "Representante", "João Silva", "Comissão total",
                        "R$ 3.865,60", "+23%", "vs. outubro", "Gerado pelo RepHub em 30/11/2026 às 18:42", "Página 1 de 1");
        assertThat(new String(pdf, StandardCharsets.ISO_8859_1)).contains("+Inter-Regular", "/FontFile2");
    }

    @Test
    void tabelaLongaRepeteOCabecalho() throws Exception {
        List<String> paginas = textos(gerar(tabela(200)));

        assertThat(paginas).hasSizeGreaterThan(4);
        assertThat(paginas).allSatisfy(p -> assertThat(p).contains("Marca", "Comissão"));
        assertThat(paginas.subList(1, paginas.size()))
                .allSatisfy(p -> assertThat(p).contains("Vendas por marca · Novembro de 2026"));
        assertThat(paginas.getLast()).contains("Página %1$d de %1$d".formatted(paginas.size()), "Total", "Marca 200");
        String tudo = String.join("\n", paginas);
        IntStream.rangeClosed(1, 200).forEach(i -> assertThat(tudo).containsPattern("Marca " + i + "(?!\\d)"));
    }

    @Test
    void semLinhas() throws Exception {
        assertThat(textos(gerar(tabela(0)))).singleElement().asString()
                .contains("Nenhum dado no período").doesNotContain("Total");
    }

    @Test
    void nomeLongoEEmoji() throws Exception {
        List<List<String>> linhas = List.of(
                List.of("Calçados e Acessórios ".repeat(6).trim(), "R$ 1,00"),
                List.of("x".repeat(120), "R$ 2,00"),
                List.of("Loja 👟 São José", "R$ 3,00"),
                List.of("鞋店", "R$ 4,00"));
        String texto = textos(gerar(new Tabela("Detalhamento", null, COLUNAS, linhas, null, false))).getFirst();

        assertThat(texto).contains("Loja São José", "R$ 4,00").doesNotContain("x".repeat(120));
        assertThat(texto.chars().filter(c -> c == 'x').count()).isEqualTo(120);
    }

    @Test
    void valoresDasColunasCabemNoEspaco() throws Exception {
        assertThat(textos(gerar(colunas(6))).getFirst()).contains("R$ 2.480,00", "Últimas semanas")
                .doesNotContain("em R$");
        assertThat(textos(gerar(colunas(13))).getFirst()).contains("2,5", "Últimas semanas, em R$ mil")
                .doesNotContain("2.480");
    }

    @Test
    void rankingLimitado() throws Exception {
        List<Item> itens = IntStream.rangeClosed(1, 14)
                .mapToObj(i -> new Item("Item " + i + ".", BigDecimal.valueOf(100 - i), "R$ " + i, null)).toList();

        assertThat(textos(gerar(new Ranking("Qual marca mais rendeu", null, itens, null, null))).getFirst())
                .contains("Item 10.", "e mais 4 na tabela").doesNotContain("Item 11.");
    }

    @Test
    void geraVariosAoMesmoTempo() {
        String esperado = String.join("", semErro(() -> textos(gerar(tabela(60)))));
        assertThat(IntStream.range(0, 16).parallel()
                .mapToObj(i -> String.join("", semErro(() -> textos(gerar(tabela(60)))))).toList())
                .isEqualTo(Collections.nCopies(16, esperado));
    }

    @Test
    void numerosDatasEPalavrasNaoQuebramNaTabela() throws Exception {
        List<Coluna> colunas = List.of(Coluna.nome("Viagem", 150), Coluna.texto("Início", 80), Coluna.texto("Status", 92),
                Coluna.numero("Vendas", 92), Coluna.numero("Comissão", 86), Coluna.numero("Despesas", 80),
                Coluna.numero("% da comissão", 70), Coluna.numero("Lucro", 86));
        for (String milhao : List.of("", "1.")) {
            String texto = textos(gerar(new Tabela("Detalhamento", null, colunas,
                    List.of(List.of("Rota Mearim e Cocais", "12/11/2026", "Em andamento", "R$ " + milhao + "128.413,35", "R$ " + milhao + "112.841,35",
                            "R$ " + milhao + "111.962,90", "66,11%", "-R$ " + milhao + "111.878,45")),
                    List.of("Total", "", "", "R$ " + milhao + "228.413,35", "R$ " + milhao + "212.841,35", "R$ " + milhao + "211.962,90",
                            "66,11%", "R$ " + milhao + "211.878,45"), true))).getFirst();
            assertThat(texto).contains("12/11/2026", "andamento", "comissão", "R$ " + milhao + "128.413,35", "R$ " + milhao + "112.841,35",
                    "R$ " + milhao + "111.962,90", "-R$ " + milhao + "111.878,45", "R$ " + milhao + "228.413,35",
                    "R$ " + milhao + "212.841,35", "R$ " + milhao + "211.962,90", "R$ " + milhao + "211.878,45");
        }
    }

    /** Só a geração: o tempo das consultas depende da rede até o Atlas. */
    @Test
    void umAnoDePedidosSaiRapido() {
        assertTimeout(Duration.ofSeconds(10), () -> gerar(tabela(3000)));
    }

    @Test
    void formatos() {
        assertThat(FormatoBr.moeda(new BigDecimal("1234.56"))).isEqualTo("R$ 1.234,56");
        assertThat(FormatoBr.moeda(BigDecimal.valueOf(-50))).isEqualTo("-R$ 50,00");
        assertThat(FormatoBr.numero(1240)).isEqualTo("1.240");
        assertThat(FormatoBr.percentual(new BigDecimal("8.5"), 1, 1)).isEqualTo("8,5%");
        assertThat(FormatoBr.percentual(BigDecimal.valueOf(3), 0, 2)).isEqualTo("3%");
        assertThat(FormatoBr.percentual(null, 1, 1)).isEqualTo("—");
        assertThat(FormatoBr.data(LocalDate.of(2026, 11, 3))).isEqualTo("03/11/2026");
    }

    private Tabela tabela(int linhas) {
        return new Tabela("Detalhamento por marca", "Da maior para a menor", COLUNAS,
                IntStream.rangeClosed(1, linhas).mapToObj(i -> List.of("Marca " + i, "R$ 1,00")).toList(),
                List.of("Total", "R$ 200,00"), false);
    }

    private Colunas colunas(int quantas) {
        return new Colunas("Comissão", "Últimas semanas", IntStream.range(0, quantas)
                .mapToObj(i -> new Barra("S" + i, new BigDecimal("2480"), i == quantas - 1)).toList(), 190);
    }

    private byte[] gerar(Bloco bloco) {
        return gerador.gerar(new RelatorioPdf("Vendas por marca", "Novembro de 2026",
                List.of(new Campo("Representante", "João Silva")),
                List.of(new Indicador("Comissão total", "R$ 3.865,60", "+23%", "vs. outubro")), List.of(bloco)), GERADO_EM);
    }

    private static List<String> textos(byte[] pdf) throws Exception {
        return TextoPdf.paginas(pdf);
    }

    private interface Acao<T> {
        T fazer() throws Exception;
    }

    private static <T> T semErro(Acao<T> acao) {
        try {
            return acao.fazer();
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }
}
