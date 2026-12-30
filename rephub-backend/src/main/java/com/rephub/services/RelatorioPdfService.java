package com.rephub.services;

import static com.rephub.pdf.FormatoBr.data;
import static com.rephub.pdf.FormatoBr.moeda;
import static com.rephub.pdf.FormatoBr.numero;
import static com.rephub.pdf.FormatoBr.percentual;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;
import java.util.function.ToDoubleFunction;

import org.springframework.stereotype.Service;

import com.rephub.dto.MarcaRelatorioResponse;
import com.rephub.dto.RelatorioPrepostosResponse.Granularidade;
import com.rephub.dto.RelatorioPrepostosResponse.Ponto;
import com.rephub.exceptions.RecursoNaoEncontradoException;
import com.rephub.models.Marca;
import com.rephub.models.Usuario;
import com.rephub.pdf.GeradorPdf;
import com.rephub.pdf.PeriodoRelatorio;
import com.rephub.pdf.PeriodoRelatorio.Evolucao;
import com.rephub.pdf.PeriodoRelatorio.Faixa;
import com.rephub.pdf.RelatorioPdf;
import com.rephub.pdf.RelatorioPdf.Barra;
import com.rephub.pdf.RelatorioPdf.Bloco;
import com.rephub.pdf.RelatorioPdf.Campo;
import com.rephub.pdf.RelatorioPdf.Coluna;
import com.rephub.pdf.RelatorioPdf.Colunas;
import com.rephub.pdf.RelatorioPdf.Indicador;
import com.rephub.pdf.RelatorioPdf.Item;
import com.rephub.pdf.RelatorioPdf.Lado;
import com.rephub.pdf.RelatorioPdf.Notas;
import com.rephub.pdf.RelatorioPdf.Ranking;
import com.rephub.pdf.RelatorioPdf.Tabela;
import com.rephub.repositories.MarcaRepository;
import com.rephub.util.Dinheiro;

import lombok.AllArgsConstructor;

/** Monta os relatórios em PDF com os mesmos serviços que alimentam as telas: os números não são recalculados aqui. */
@Service
@AllArgsConstructor
public class RelatorioPdfService {

    // O servidor roda em UTC; data e hora do documento são as do representante
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    private static final String SEM_ANTERIOR = "Sem período anterior";
    private static final String SEM_MARCA = "sem-marca"; // id que RelatorioService dá aos pedidos sem marca

    private final RelatorioService relatorioService;
    private final PedidoService pedidoService;
    private final MarcaRepository marcaRepository;
    private final GeradorPdf gerador;

    public record Arquivo(String nome, byte[] conteudo) {
    }

    // ---------------------------------------------------------------- vendas por marca

    /** marcaId vazio = todas. Marca que não é do usuário nem aparece nos pedidos dele responde 404. */
    public Arquivo marcas(Usuario usuario, PeriodoRelatorio periodo, String marcaId) {
        boolean todas = marcaId == null || marcaId.isBlank();
        List<MarcaRelatorioResponse> linhas = linhasPorMarca(usuario, periodo.inicio(), periodo.fim(), marcaId);
        MarcaRelatorioResponse total = somar(linhas);
        MarcaRelatorioResponse antes = periodo.anterior()
                .map(a -> somar(linhasPorMarca(usuario, a.inicio(), a.fim(), marcaId)))
                .filter(t -> t.getTotalPedidos() > 0).orElse(null);
        Comparacao vs = new Comparacao(periodo, antes != null);

        List<Campo> campos = List.of(
                new Campo("Representante", usuario.getNomeCompleto()),
                new Campo("Período", periodo.intervalo()),
                new Campo("Comparado com", vs.campo()),
                todas ? new Campo("Marcas com pedidos", numero(linhas.size()))
                        : new Campo("Marca", linhas.isEmpty() ? nomeDaMarca(usuario, marcaId) : linhas.getFirst().getNome()));
        List<Indicador> resumo = List.of(
                vs.percentual("Comissão total", dinheiro(total.getValorTotalComissao()), total, antes, MarcaRelatorioResponse::getValorTotalComissao),
                vs.percentual("Valor em vendas", dinheiro(total.getValorTotalVendas()), total, antes, MarcaRelatorioResponse::getValorTotalVendas),
                vs.percentual("Pares", numero(total.getTotalPares()), total, antes, MarcaRelatorioResponse::getTotalPares),
                vs.quantidade("Pedidos", total.getTotalPedidos(), antes == null ? 0 : antes.getTotalPedidos()));

        List<Bloco> blocos = new ArrayList<>();
        boolean comparaMarcas = todas && !linhas.isEmpty();
        if (comparaMarcas) {
            blocos.add(evolucao(usuario, periodo, null, Ponto::valorTotalComissao, 190));
            blocos.add(new Ranking("Qual marca mais rendeu", "Comissão por marca", linhas.stream()
                    .map(m -> item(m.getNome(), Dinheiro.deDouble(m.getValorTotalComissao()), Dinheiro.deDouble(total.getValorTotalComissao())))
                    .toList(), null, "A porcentagem é a parte da marca na comissão total."));
        }
        blocos.add(new Tabela("Detalhamento por marca", todas ? "Da maior para a menor comissão" : null,
                List.of(Coluna.nome("Marca", 154), Coluna.numero("Pedidos", 70), Coluna.numero("Pares", 70), Coluna.numero("Vendas", 112),
                        Coluna.numero("Valor por pedido", 105), Coluna.numero("Comissão média", 84), Coluna.numero("Comissão", 105)),
                linhas.stream().map(m -> linhaDaMarca(m.getNome(), m)).toList(), linhaDaMarca("Total", total), false));
        if (comparaMarcas) {
            blocos.add(new Lado(
                    porMedida("Qual marca paga melhor", linhas, total, RelatorioPdfService::comissaoMedia, v -> percentual(v, 1, 1)),
                    porMedida("Qual marca faz pedidos maiores", linhas, total, RelatorioPdfService::valorPorPedido, v -> moeda(v)), 0.5f));
        }
        if (!linhas.isEmpty()) {
            List<Campo> notas = new ArrayList<>(List.of(
                    new Campo("Comissão média", "Comissão dividida pelo valor em vendas da marca."),
                    new Campo("Valor por pedido", "Valor em vendas dividido pelo número de pedidos.")));
            if (comparaMarcas) {
                notas.add(new Campo("Média geral", "Calculada sobre o total do período, e não pela média das marcas."));
            }
            if (antes != null) {
                notas.add(new Campo("Comparação", periodo.anterior()
                        .map(a -> "Variação em relação ao período de " + data(a.inicio()) + " a " + data(a.fim()) + ".").orElseThrow()));
            }
            blocos.add(new Notas("Como ler os números", notas));
        }
        return arquivo("marcas-" + periodo.paraArquivo(), new RelatorioPdf("Vendas por marca", periodo.texto(), campos, resumo, blocos));
    }

    private List<MarcaRelatorioResponse> linhasPorMarca(Usuario usuario, LocalDate inicio, LocalDate fim, String marcaId) {
        LocalDateTime de = inicio == null ? null : inicio.atStartOfDay();
        LocalDateTime ate = fim == null ? null : fim.atTime(LocalTime.MAX);
        return relatorioService.gerarRelatorio(usuario.getId(), de, ate).getVendasPorMarca().stream()
                .filter(m -> marcaId == null || marcaId.isBlank() || marcaId.equals(m.getId()))
                .sorted(Comparator.comparingDouble(MarcaRelatorioResponse::getValorTotalComissao).reversed()
                        .thenComparing(MarcaRelatorioResponse::getNome, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private String nomeDaMarca(Usuario usuario, String marcaId) {
        if (SEM_MARCA.equals(marcaId)) {
            return "Sem marca";
        }
        return marcaRepository.findByIdAndUsuario_Id(marcaId, usuario.getId()).map(Marca::getNome)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Marca não encontrada"));
    }

    private static MarcaRelatorioResponse somar(List<MarcaRelatorioResponse> linhas) {
        MarcaRelatorioResponse total = new MarcaRelatorioResponse(null, "Total", 0, 0, 0, 0);
        for (MarcaRelatorioResponse m : linhas) {
            total.setTotalPedidos(total.getTotalPedidos() + m.getTotalPedidos());
            total.setTotalPares(total.getTotalPares() + m.getTotalPares());
            total.setValorTotalVendas(total.getValorTotalVendas() + m.getValorTotalVendas());
            total.setValorTotalComissao(total.getValorTotalComissao() + m.getValorTotalComissao());
        }
        return total;
    }

    private static List<String> linhaDaMarca(String nome, MarcaRelatorioResponse m) {
        BigDecimal porPedido = valorPorPedido(m);
        return List.of(nome, numero(m.getTotalPedidos()), numero(m.getTotalPares()), dinheiro(m.getValorTotalVendas()),
                porPedido == null ? "—" : moeda(porPedido), percentual(comissaoMedia(m), 1, 1), dinheiro(m.getValorTotalComissao()));
    }

    // Mesmas contas de src/lib/medidasRelatorio.ts; null quando não há por que dividir
    private static BigDecimal comissaoMedia(MarcaRelatorioResponse m) {
        return m.getValorTotalVendas() > 0 ? BigDecimal.valueOf(m.getValorTotalComissao() / m.getValorTotalVendas() * 100) : null;
    }

    private static BigDecimal valorPorPedido(MarcaRelatorioResponse m) {
        return m.getTotalPedidos() > 0 ? BigDecimal.valueOf(m.getValorTotalVendas() / m.getTotalPedidos()) : null;
    }

    private static Ranking porMedida(String titulo, List<MarcaRelatorioResponse> linhas, MarcaRelatorioResponse total,
                                     Function<MarcaRelatorioResponse, BigDecimal> medida, Function<BigDecimal, String> formato) {
        BigDecimal media = medida.apply(total);
        return new Ranking(titulo, null, linhas.stream()
                .map(m -> {
                    BigDecimal valor = medida.apply(m);
                    BigDecimal v = valor == null ? BigDecimal.ZERO : valor;
                    return new Item(m.getNome(), v, formato.apply(v), null);
                })
                .sorted(Comparator.comparing(Item::valor).reversed()).toList(),
                media, media == null ? null : "Média geral: " + formato.apply(media));
    }

    // ---------------------------------------------------------------- comum

    private Colunas evolucao(Usuario usuario, PeriodoRelatorio periodo, String prepostoId, Function<Ponto, BigDecimal> medida,
                             float altura) {
        LocalDate hoje = LocalDate.now(FUSO);
        Evolucao evolucao;
        List<Ponto> pontos;
        if (periodo.inicio() == null) {
            // O primeiro ano só é conhecido depois da consulta
            pontos = pedidoService.serieDePedidos(usuario.getId(), prepostoId, Granularidade.ANO, null, null);
            int primeiroAno = pontos.isEmpty() ? hoje.getYear() : Integer.parseInt(pontos.getFirst().periodo());
            evolucao = periodo.evolucao(hoje, Math.min(primeiroAno, hoje.getYear()));
        } else {
            evolucao = periodo.evolucao(hoje, hoje.getYear());
            pontos = pedidoService.serieDePedidos(usuario.getId(), prepostoId, evolucao.granularidade(),
                    evolucao.faixas().getFirst().inicio(), evolucao.faixas().getLast().fim());
        }
        return new Colunas(evolucao.titulo(), evolucao.subtitulo(), evolucao.faixas().stream()
                .map(f -> new Barra(f.rotulo(), f.futura() ? null : somarNaFaixa(f, pontos, medida), f.destaque())).toList(), altura);
    }

    // O ponto é um dia, um mês ou um ano: compara só o pedaço da data que ele tem
    private static BigDecimal somarNaFaixa(Faixa faixa, List<Ponto> pontos, Function<Ponto, BigDecimal> medida) {
        return pontos.stream().filter(p -> {
            int n = p.periodo().length();
            return p.periodo().compareTo(faixa.inicio().toString().substring(0, n)) >= 0
                    && p.periodo().compareTo(faixa.fim().toString().substring(0, n)) <= 0;
        }).map(medida).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static Item item(String nome, BigDecimal valor, BigDecimal total) {
        String parte = total.signum() == 0 ? null : Math.round(valor.doubleValue() / total.doubleValue() * 100) + "%";
        return new Item(nome, valor, moeda(valor), parte);
    }

    private static String dinheiro(double valor) {
        return moeda(Dinheiro.deDouble(valor));
    }

    private Arquivo arquivo(String nome, RelatorioPdf relatorio) {
        return new Arquivo("relatorio-" + nome + ".pdf", gerador.gerar(relatorio, LocalDateTime.now(FUSO)));
    }

    /** Notas do resumo: quanto cada total mudou em relação ao período anterior, quando ele teve pedidos. */
    private record Comparacao(PeriodoRelatorio periodo, boolean existe) {

        String campo() {
            return existe ? periodo.textoDoAnterior() : "—";
        }

        <T> Indicador percentual(String rotulo, String valor, T atual, T antes, ToDoubleFunction<T> medida) {
            double base = existe ? medida.applyAsDouble(antes) : 0;
            return base == 0 ? new Indicador(rotulo, valor, null, SEM_ANTERIOR)
                    : indicador(rotulo, valor, Math.round((medida.applyAsDouble(atual) / base - 1) * 100), "%");
        }

        Indicador quantidade(String rotulo, long atual, long antes) {
            return existe ? indicador(rotulo, numero(atual), atual - antes, "")
                    : new Indicador(rotulo, numero(atual), null, SEM_ANTERIOR);
        }

        private Indicador indicador(String rotulo, String valor, long diferenca, String unidade) {
            return new Indicador(rotulo, valor, (diferenca > 0 ? "+" : "") + numero(diferenca) + unidade,
                    "vs. " + periodo.anterior().orElseThrow().rotulo());
        }
    }
}
