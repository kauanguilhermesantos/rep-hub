package com.rephub.pdf;

import static com.rephub.dto.RelatorioPrepostosResponse.Granularidade.ANO;
import static com.rephub.dto.RelatorioPrepostosResponse.Granularidade.DIA;
import static com.rephub.dto.RelatorioPrepostosResponse.Granularidade.MES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.rephub.exceptions.CampoInvalidoException;
import com.rephub.pdf.PeriodoRelatorio.Anterior;
import com.rephub.pdf.PeriodoRelatorio.Evolucao;
import com.rephub.pdf.PeriodoRelatorio.Faixa;

/** Mesmos casos de src/lib/periodo.test.ts: o PDF e a tela precisam falar do mesmo período. */
class PeriodoRelatorioTest {

    private static final LocalDate HOJE = LocalDate.of(2026, 11, 30);
    private static final PeriodoRelatorio MES_ATUAL = de("mes", "2026-11-01", "2026-11-30");
    private static final PeriodoRelatorio ANO_ATUAL = de("ano", "2026-01-01", "2026-11-30");
    private static final PeriodoRelatorio TUDO = new PeriodoRelatorio("tudo", null, null);

    @Test
    void textoIntervaloEArquivo() {
        assertThat(MES_ATUAL.texto()).isEqualTo("Novembro de 2026");
        assertThat(MES_ATUAL.intervalo()).isEqualTo("01/11/2026 a 30/11/2026");
        assertThat(MES_ATUAL.paraArquivo()).isEqualTo("2026-11");
        assertThat(ANO_ATUAL.texto()).isEqualTo("Janeiro a novembro de 2026");
        assertThat(de("ano", "2027-01-01", "2027-01-05").texto()).isEqualTo("Janeiro de 2027");
        assertThat(ANO_ATUAL.paraArquivo()).isEqualTo("2026");
        assertThat(TUDO.texto()).isEqualTo("Todo o histórico");
        assertThat(TUDO.intervalo()).isEqualTo("Todo o histórico");
        assertThat(TUDO.paraArquivo()).isEqualTo("tudo");
        assertThat(de("7d", "2026-12-24", "2026-12-30").texto()).isEqualTo("Últimos 7 dias");
        assertThat(de("7d", "2026-12-24", "2026-12-30").paraArquivo()).isEqualTo("2026-12-24-a-2026-12-30");
        assertThat(de("semana", "2026-12-21", "2026-12-27").texto()).isEqualTo("Semana de 21/12/2026 a 27/12/2026");
        assertThat(de("datas", "2026-11-10", "2026-11-10").texto()).isEqualTo("10/11/2026");
        assertThat(de("datas", "2026-11-10", "2026-11-12").texto()).isEqualTo("10/11/2026 a 12/11/2026");
    }

    @Test
    void periodoAnterior() {
        assertThat(de("semana", "2026-12-21", "2026-12-27").anterior()).contains(anterior("2026-12-14", "2026-12-20", "semana anterior"));
        assertThat(MES_ATUAL.anterior()).contains(anterior("2026-10-01", "2026-10-31", "outubro"));
        assertThat(de("mes", "2027-01-01", "2027-01-05").anterior()).contains(anterior("2026-12-01", "2026-12-31", "dezembro"));
        assertThat(ANO_ATUAL.anterior()).contains(anterior("2025-01-01", "2025-11-30", "jan–nov 2025"));
        assertThat(de("ano", "2027-01-01", "2027-01-05").anterior().orElseThrow().rotulo()).isEqualTo("jan 2026");
        assertThat(de("ano", "2028-01-01", "2028-02-29").anterior().orElseThrow().fim()).isEqualTo("2027-02-28");
        assertThat(de("7d", "2026-11-24", "2026-11-30").anterior()).contains(anterior("2026-11-17", "2026-11-23", "7 dias antes"));
        assertThat(de("datas", "2026-11-10", "2026-11-12").anterior()).contains(anterior("2026-11-07", "2026-11-09", "período anterior"));
        assertThat(TUDO.anterior()).isEmpty();
    }

    @Test
    void evolucaoPorDia() {
        LocalDate quinta = LocalDate.of(2026, 12, 24);
        Evolucao e = de("semana", "2026-12-21", "2026-12-27").evolucao(quinta, 2026);
        assertThat(e.titulo()).isEqualTo("Comissão dia a dia");
        assertThat(e.subtitulo()).isEqualTo("21/12 a 27/12");
        assertThat(e.granularidade()).isEqualTo(DIA);
        assertThat(rotulos(e)).containsExactly("21/12", "22/12", "23/12", "24/12", "25/12", "26/12", "27/12");
        assertThat(destaques(e)).containsExactly("24/12");
        assertThat(futuras(e)).containsExactly("25/12", "26/12", "27/12");

        assertThat(de("7d", "2026-11-24", "2026-11-30").evolucao(HOJE, 2026).faixas()).hasSize(7).last()
                .isEqualTo(new Faixa("30/11", HOJE, HOJE, true, false));
    }

    @Test
    void evolucaoPorSemana() {
        Evolucao e = de("30d", "2026-11-01", "2026-11-30").evolucao(HOJE, 2026);
        assertThat(e.titulo()).isEqualTo("Comissão semana a semana");
        assertThat(e.subtitulo()).isEqualTo("Últimas 5 semanas, pelo dia em que começam");
        assertThat(e.granularidade()).isEqualTo(DIA);
        assertThat(e.faixas()).hasSize(5).last()
                .isEqualTo(new Faixa("24/11", LocalDate.of(2026, 11, 24), HOJE, true, false));
        assertThat(de("90d", "2026-09-02", "2026-11-30").evolucao(HOJE, 2026).faixas()).hasSize(13);
    }

    @Test
    void evolucaoPorMes() {
        Evolucao mes = MES_ATUAL.evolucao(HOJE, 2026);
        assertThat(mes.titulo()).isEqualTo("Comissão mês a mês");
        assertThat(mes.subtitulo()).isEqualTo("Últimos 6 meses");
        assertThat(mes.granularidade()).isEqualTo(MES);
        assertThat(rotulos(mes)).containsExactly("Jun", "Jul", "Ago", "Set", "Out", "Nov");
        assertThat(mes.faixas().getLast()).isEqualTo(new Faixa("Nov", LocalDate.of(2026, 11, 1), HOJE, true, false));

        Evolucao ano = ANO_ATUAL.evolucao(HOJE, 2026);
        assertThat(ano.subtitulo()).isEqualTo("Janeiro a dezembro de 2026");
        assertThat(ano.faixas()).hasSize(12);
        assertThat(destaques(ano)).containsExactly("Nov");
        assertThat(futuras(ano)).containsExactly("Dez");
    }

    @Test
    void evolucaoDeDatasLivres() {
        Evolucao curto = de("datas", "2026-01-15", "2026-02-10").evolucao(HOJE, 2026);
        assertThat(rotulos(curto)).containsExactly("Set", "Out", "Nov", "Dez", "Jan", "Fev");
        assertThat(curto.subtitulo()).isEqualTo("Meses completos, de setembro de 2025 a fevereiro de 2026");
        assertThat(destaques(curto)).containsExactly("Jan", "Fev");

        Evolucao doze = de("datas", "2025-12-05", "2026-11-30").evolucao(HOJE, 2026);
        assertThat(doze.granularidade()).isEqualTo(MES);
        assertThat(doze.faixas()).hasSize(12).first().extracting(Faixa::inicio).isEqualTo(LocalDate.of(2025, 12, 1));
        assertThat(destaques(doze)).containsExactly("Nov");

        Evolucao longo = de("datas", "2025-11-30", "2026-11-30").evolucao(HOJE, 2026);
        assertThat(longo.titulo()).isEqualTo("Comissão ano a ano");
        assertThat(longo.subtitulo()).isEqualTo("Anos completos de 2025 a 2026");
        assertThat(longo.granularidade()).isEqualTo(ANO);
    }

    @Test
    void evolucaoDeTudo() {
        Evolucao e = TUDO.evolucao(HOJE, 2024);
        assertThat(e.subtitulo()).isEqualTo("2024 a 2026");
        assertThat(rotulos(e)).containsExactly("2024", "2025", "2026");
        assertThat(e.faixas().getLast()).isEqualTo(
                new Faixa("2026", LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31), true, false));
        assertThat(rotulos(TUDO.evolucao(HOJE, 2026))).containsExactly("2026");
    }

    @Test
    void periodoInvalido() {
        assertThatThrownBy(() -> de("trimestre", "2026-11-01", "2026-11-30")).isInstanceOf(CampoInvalidoException.class);
        assertThatThrownBy(() -> new PeriodoRelatorio("mes", null, null)).isInstanceOf(CampoInvalidoException.class);
        assertThatThrownBy(() -> new PeriodoRelatorio("datas", HOJE, null)).isInstanceOf(CampoInvalidoException.class);
        assertThatThrownBy(() -> de("datas", "2026-11-30", "2026-11-01")).isInstanceOf(CampoInvalidoException.class);
    }

    private static PeriodoRelatorio de(String id, String inicio, String fim) {
        return new PeriodoRelatorio(id, LocalDate.parse(inicio), LocalDate.parse(fim));
    }

    private static Anterior anterior(String inicio, String fim, String rotulo) {
        return new Anterior(LocalDate.parse(inicio), LocalDate.parse(fim), rotulo);
    }

    private static List<String> rotulos(Evolucao e) {
        return e.faixas().stream().map(Faixa::rotulo).toList();
    }

    private static List<String> destaques(Evolucao e) {
        return e.faixas().stream().filter(Faixa::destaque).map(Faixa::rotulo).toList();
    }

    private static List<String> futuras(Evolucao e) {
        return e.faixas().stream().filter(Faixa::futura).map(Faixa::rotulo).toList();
    }
}
