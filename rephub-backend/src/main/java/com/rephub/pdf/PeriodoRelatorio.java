package com.rephub.pdf;

import static com.rephub.pdf.FormatoBr.data;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

import com.rephub.dto.RelatorioPrepostosResponse.Granularidade;
import com.rephub.exceptions.CampoInvalidoException;
import com.rephub.services.PedidoService;

/**
 * Período escolhido na tela. Mesmas regras de src/lib/periodo.ts (ids, período anterior e colunas do gráfico):
 * uma mudança lá precisa vir para cá. Em "tudo" as datas são null.
 */
public record PeriodoRelatorio(String id, LocalDate inicio, LocalDate fim) {

    private static final List<String> IDS = List.of("semana", "7d", "30d", "90d", "mes", "ano", "tudo", "datas");
    private static final String[] MESES = {"janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
            "setembro", "outubro", "novembro", "dezembro"};
    private static final DateTimeFormatter DIA_MES = DateTimeFormatter.ofPattern("dd/MM");

    /** rotulo completa "vs. ...": "outubro", "semana anterior", "7 dias antes". */
    public record Anterior(LocalDate inicio, LocalDate fim, String rotulo) {
    }

    /** Uma coluna do gráfico, com as duas datas inclusive. */
    public record Faixa(String rotulo, LocalDate inicio, LocalDate fim, boolean destaque, boolean futura) {
        private static Faixa de(String rotulo, LocalDate inicio, LocalDate fim, LocalDate hoje) {
            return new Faixa(rotulo, inicio, fim, !inicio.isAfter(hoje) && !fim.isBefore(hoje), inicio.isAfter(hoje));
        }
    }

    public record Evolucao(String titulo, String subtitulo, Granularidade granularidade, List<Faixa> faixas) {
    }

    public PeriodoRelatorio {
        if (!IDS.contains(id)) {
            throw new CampoInvalidoException("periodo", "Período desconhecido");
        }
        if (id.equals("tudo")) {
            inicio = null;
            fim = null;
        } else {
            if (inicio == null && fim == null) {
                throw new CampoInvalidoException("inicio", "Informe o início e o fim do período");
            }
            PedidoService.validarPeriodo(inicio, fim);
            // Mesmo mínimo do seletor da tela; sem limites, "datas" desenharia milhares de colunas
            if (inicio.getYear() < 2000 || fim.getYear() > 2100) {
                throw new CampoInvalidoException("inicio", "Informe datas entre 2000 e 2100");
            }
        }
    }

    public String texto() {
        return switch (id) {
            case "tudo" -> "Todo o histórico";
            case "mes" -> maiuscula(MESES[fim.getMonthValue() - 1]) + " de " + fim.getYear();
            case "ano" -> fim.getMonthValue() == 1 ? "Janeiro de " + fim.getYear()
                    : "Janeiro a " + MESES[fim.getMonthValue() - 1] + " de " + fim.getYear();
            case "datas" -> inicio.equals(fim) ? data(inicio) : intervalo();
            case "semana" -> "Semana de " + intervalo();
            default -> "Últimos " + id.replace("d", "") + " dias";
        };
    }

    public String intervalo() {
        return inicio == null ? texto() : data(inicio) + " a " + data(fim);
    }

    /** Trecho do nome do arquivo. */
    public String paraArquivo() {
        return switch (id) {
            case "tudo" -> "tudo";
            case "mes" -> YearMonth.from(fim).toString();
            case "ano" -> String.valueOf(fim.getYear());
            default -> inicio + "-a-" + fim;
        };
    }

    public Optional<Anterior> anterior() {
        return Optional.ofNullable(switch (id) {
            case "tudo" -> null;
            case "mes" -> {
                YearMonth mes = YearMonth.from(inicio).minusMonths(1);
                yield new Anterior(mes.atDay(1), mes.atEndOfMonth(), MESES[mes.getMonthValue() - 1]);
            }
            case "ano" -> {
                LocalDate ate = fim.minusYears(1); // 29/02 vira 28/02
                yield new Anterior(ate.withDayOfYear(1), ate, ate.getMonthValue() == 1 ? "jan " + ate.getYear()
                        : "jan–" + MESES[ate.getMonthValue() - 1].substring(0, 3) + " " + ate.getYear());
            }
            default -> {
                long dias = ChronoUnit.DAYS.between(inicio, fim) + 1;
                yield new Anterior(inicio.minusDays(dias), inicio.minusDays(1), switch (id) {
                    case "semana" -> "semana anterior";
                    case "datas" -> "período anterior";
                    default -> dias + " dias antes";
                });
            }
        });
    }

    /** "Outubro de 2026" quando a comparação é com um mês inteiro; senão, as datas. */
    public String textoDoAnterior() {
        return anterior().map(a -> id.equals("mes") ? new PeriodoRelatorio("mes", a.inicio(), a.fim()).texto()
                : data(a.inicio()) + " a " + data(a.fim())).orElse(FormatoBr.SEM_VALOR);
    }

    /** Colunas do gráfico de evolução. primeiroAno só vale para "tudo". */
    public Evolucao evolucao(LocalDate hoje, int primeiroAno) {
        return switch (id) {
            case "semana", "7d" -> new Evolucao("Comissão dia a dia", DIA_MES.format(inicio) + " a " + DIA_MES.format(fim),
                    Granularidade.DIA, IntStream.range(0, 7).mapToObj(inicio::plusDays)
                            .map(dia -> Faixa.de(DIA_MES.format(dia), dia, dia, hoje)).toList());
            case "30d", "90d" -> porSemana(id.equals("30d") ? 5 : 13, hoje);
            case "mes" -> porMes("Últimos 6 meses", YearMonth.from(fim), 6, hoje);
            case "ano" -> porMes("Janeiro a dezembro de " + fim.getYear(), YearMonth.of(fim.getYear(), 12), 12, hoje);
            case "tudo" -> porAno("", primeiroAno, hoje.getYear(), hoje);
            default -> deDatasLivres(hoje);
        };
    }

    private Evolucao porSemana(int semanas, LocalDate hoje) {
        return new Evolucao("Comissão semana a semana", "Últimas " + semanas + " semanas, pelo dia em que começam",
                Granularidade.DIA, IntStream.range(0, semanas)
                        .mapToObj(i -> fim.minusDays((semanas - 1 - i) * 7L + 6))
                        .map(dia -> Faixa.de(DIA_MES.format(dia), dia, dia.plusDays(6), hoje)).toList());
    }

    private Evolucao porMes(String subtitulo, YearMonth ultimo, int quantos, LocalDate hoje) {
        return new Evolucao("Comissão mês a mês", subtitulo, Granularidade.MES, IntStream.range(0, quantos)
                .mapToObj(i -> ultimo.minusMonths(quantos - 1L - i))
                .map(m -> Faixa.de(maiuscula(MESES[m.getMonthValue() - 1].substring(0, 3)), m.atDay(1), m.atEndOfMonth(), hoje))
                .toList());
    }

    private Evolucao porAno(String antes, int de, int ate, LocalDate hoje) {
        return new Evolucao("Comissão ano a ano", antes + de + " a " + ate, Granularidade.ANO,
                IntStream.rangeClosed(de, ate).mapToObj(ano -> new Faixa(String.valueOf(ano), LocalDate.of(ano, 1, 1),
                        LocalDate.of(ano, 12, 31), ano == ate, ano > hoje.getYear())).toList());
    }

    private Evolucao deDatasLivres(LocalDate hoje) {
        YearMonth ultimo = YearMonth.from(fim);
        int escolhidos = (int) ChronoUnit.MONTHS.between(YearMonth.from(inicio), ultimo) + 1;
        if (escolhidos > 12) {
            return porAno("Anos completos de ", inicio.getYear(), fim.getYear(), hoje);
        }
        int total = Math.max(6, escolhidos);
        YearMonth primeiro = ultimo.minusMonths(total - 1L);
        String subtitulo = "Meses completos, de " + MESES[primeiro.getMonthValue() - 1]
                + (primeiro.getYear() == ultimo.getYear() ? "" : " de " + primeiro.getYear())
                + " a " + MESES[ultimo.getMonthValue() - 1] + " de " + ultimo.getYear();
        Evolucao meses = porMes(subtitulo, ultimo, total, hoje);
        // Com meses a mais para completar 6, destaca os escolhidos; senão, só o último
        int destacados = total > escolhidos ? escolhidos : 1;
        return new Evolucao(meses.titulo(), subtitulo, meses.granularidade(), IntStream.range(0, total).mapToObj(i -> {
            Faixa f = meses.faixas().get(i);
            return new Faixa(f.rotulo(), f.inicio(), f.fim(), i >= total - destacados, f.futura());
        }).toList());
    }

    private static String maiuscula(String texto) {
        return Character.toUpperCase(texto.charAt(0)) + texto.substring(1);
    }
}
