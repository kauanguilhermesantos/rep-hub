package com.rephub.services;

import static com.rephub.pdf.FormatoBr.SEM_VALOR;
import static com.rephub.pdf.FormatoBr.moeda;
import static com.rephub.pdf.FormatoBr.numero;
import static com.rephub.pdf.FormatoBr.percentual;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.function.ToDoubleFunction;

import org.springframework.stereotype.Service;

import com.rephub.dto.MarcaRelatorioResponse;
import com.rephub.dto.PedidoViagemResponse;
import com.rephub.dto.PedidosViagemResponse;
import com.rephub.dto.RelatorioDespesasResponse;
import com.rephub.dto.RelatorioDespesasResponse.Agrupamento;
import com.rephub.dto.RelatorioPrepostosResponse;
import com.rephub.dto.RelatorioPrepostosResponse.Granularidade;
import com.rephub.dto.RelatorioPrepostosResponse.Ponto;
import com.rephub.dto.ResumoPrepostoResponse;
import com.rephub.dto.ViagemResponse;
import com.rephub.exceptions.RecursoNaoEncontradoException;
import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Preposto;
import com.rephub.models.StatusViagem;
import com.rephub.models.Usuario;
import com.rephub.pdf.FormatoBr;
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
import com.rephub.repositories.PrepostoRepository;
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

    // Mesmos rótulos de FORMAS_PAGAMENTO em src/services/despesasService.ts
    private static final Map<String, String> FORMAS_PAGAMENTO = Map.of("DINHEIRO", "Dinheiro", "PIX", "Pix",
            "CARTAO_CREDITO", "Cartão de crédito", "CARTAO_DEBITO", "Cartão de débito",
            "TRANSFERENCIA", "Transferência bancária", "OUTRO", "Outro");

    private final RelatorioService relatorioService;
    private final PedidoService pedidoService;
    private final ViagemService viagemService;
    private final MarcaRepository marcaRepository;
    private final PrepostoRepository prepostoRepository;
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
            blocos.add(evolucao(usuario, periodo, null, Ponto::valorTotalComissao, "", 190));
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
                porPedido == null ? SEM_VALOR : moeda(porPedido), percentual(comissaoMedia(m), 1, 1), dinheiro(m.getValorTotalComissao()));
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

    // ---------------------------------------------------------------- prepostos

    /**
     * prepostoId vazio = todos. O PDF de um preposto só pode ser entregue a ele, então não mostra a comissão
     * total do representante nem o 1/12, que cria a expectativa de um valor a receber no fim do ano.
     */
    public Arquivo prepostos(Usuario usuario, PeriodoRelatorio periodo, String prepostoId) {
        boolean todos = prepostoId == null || prepostoId.isBlank();
        Preposto preposto = todos ? null : prepostoRepository.findByIdAndUsuarioId(prepostoId, usuario.getId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Preposto não encontrado"));
        RelatorioPrepostosResponse relatorio = pedidoService.relatorioPrepostos(usuario.getId(), prepostoId, periodo.inicio(), periodo.fim());
        List<Pedido> pedidos = pedidoService.pedidosDoRelatorioPrepostos(usuario.getId(), prepostoId, periodo.inicio(), periodo.fim());
        ResumoPrepostoResponse total = relatorio.total();
        ResumoPrepostoResponse antes = periodo.anterior()
                .map(a -> pedidoService.relatorioPrepostos(usuario.getId(), prepostoId, a.inicio(), a.fim()).total())
                .filter(t -> t.getTotalPedidos() > 0).orElse(null);
        Comparacao vs = new Comparacao(periodo, antes != null);

        List<Campo> campos = List.of(
                new Campo("Representante", usuario.getNomeCompleto()),
                new Campo("Período", periodo.intervalo()),
                new Campo("Comparado com", vs.campo()),
                todos ? new Campo("Preposto", "Todos") : new Campo("Marcas vendidas", numero(pedidos.stream()
                        .map(Pedido::getMarca).filter(Objects::nonNull).map(Marca::getId).distinct().count())));

        List<Indicador> resumo = new ArrayList<>(List.of(
                vs.percentual(todos ? "Comissão dos prepostos" : "Comissão do preposto", moeda(total.getValorTotalComissaoPreposto()), total, antes,
                        t -> t.getValorTotalComissaoPreposto().doubleValue()),
                vs.percentual("Valor vendido", moeda(total.getValorTotalVendas()), total, antes, t -> t.getValorTotalVendas().doubleValue())));
        if (todos) {
            resumo.add(vs.percentual("Comissão total", moeda(total.getValorTotalComissao()), total, antes,
                    t -> t.getValorTotalComissao().doubleValue()));
            resumo.add(new Indicador("1/12 dos prepostos", moeda(total.getUmDozeAvos()), null, "da comissão"));
        }
        resumo.add(vs.percentual("Pares", numero(total.getTotalPares()), total, antes, ResumoPrepostoResponse::getTotalPares));
        resumo.add(vs.quantidade("Pedidos", total.getTotalPedidos(), antes == null ? 0 : antes.getTotalPedidos()));

        List<Bloco> blocos = new ArrayList<>();
        if (!pedidos.isEmpty() && todos) {
            List<RelatorioPrepostosResponse.Linha> linhas = relatorio.prepostos().stream()
                    .sorted(Comparator.comparing((RelatorioPrepostosResponse.Linha l) -> l.totais().getValorTotalComissaoPreposto()).reversed())
                    .toList();
            blocos.add(new Tabela("Fechamento por preposto", "Da maior para a menor comissão",
                    List.of(Coluna.nome("Preposto", 155), Coluna.numero("Pedidos", 63), Coluna.numero("Pares", 55), Coluna.numero("Valor vendido", 102),
                            Coluna.numero("Comissão total", 97), Coluna.numero("% médio", 62), Coluna.numero("1/12", 75), Coluna.numero("Comissão do preposto", 89)),
                    linhas.stream().map(l -> linhaDoPreposto(l.nome() + (l.ativo() ? "" : " (inativo)"), l.totais())).toList(),
                    linhaDoPreposto("Total", total), false));
            blocos.add(new Lado(evolucao(usuario, periodo, null, Ponto::valorTotalComissaoPreposto, "", 150),
                    new Ranking("Quem ganhou mais comissão", null, linhas.stream()
                            .map(l -> item(l.nome(), l.totais().getValorTotalComissaoPreposto(), total.getValorTotalComissaoPreposto())).toList(),
                            null, "A porcentagem é a parte de cada um na comissão dos prepostos."), 0.555f));
        } else if (!pedidos.isEmpty()) {
            blocos.add(evolucao(usuario, periodo, prepostoId, Ponto::valorTotalComissaoPreposto, ", comissão do preposto", 66));
        }
        blocos.add(pedidosDosPrepostos(pedidos, total, todos));

        String tipo = todos ? "prepostos-" : "preposto-";
        return arquivo(tipo + periodo.paraArquivo(), new RelatorioPdf(todos ? "Prepostos" : preposto.getNome(),
                todos ? periodo.texto() : "Fechamento do preposto · " + periodo.texto(), campos, resumo, blocos));
    }

    private static Tabela pedidosDosPrepostos(List<Pedido> pedidos, ResumoPrepostoResponse total, boolean comPreposto) {
        List<Coluna> colunas = new ArrayList<>(List.of(Coluna.texto("Data", 83), Coluna.nome("Cliente", comPreposto ? 146 : 190),
                Coluna.texto("Marca", comPreposto ? 92 : 140), Coluna.numero("Valor do pedido", 98),
                Coluna.numero("% do preposto", 72), Coluna.numero("Comissão do preposto", 90)));
        List<String> totais = new ArrayList<>(List.of("Total", "", "", moeda(total.getValorTotalVendas()),
                percentual(percentualMedio(total), 2, 2), moeda(total.getValorTotalComissaoPreposto())));
        if (comPreposto) {
            colunas.add(2, Coluna.texto("Preposto", 117));
            totais.add(2, "");
        }
        return new Tabela("Pedidos do período", quantos(pedidos.size(), "pedido", "pedidos") + ", do mais recente para o mais antigo",
                colunas, pedidos.stream().map(p -> {
                    List<String> linha = new ArrayList<>(List.of(data(p.getDataCadastro()), texto(p.getCliente()),
                            texto(p.getMarca() == null ? "Sem marca" : p.getMarca().getNome()), moeda(Dinheiro.deDouble(p.getValorTotal())),
                            percentual(p.getComissaoPrepostoPercentual(), 0, 2), moeda(p.getValorComissaoPreposto())));
                    if (comPreposto) {
                        linha.add(2, p.getPrepostoNome() == null ? "Preposto removido" : p.getPrepostoNome());
                    }
                    return linha;
                }).toList(), totais, true);
    }

    private static List<String> linhaDoPreposto(String nome, ResumoPrepostoResponse t) {
        return List.of(nome, numero(t.getTotalPedidos()), numero(t.getTotalPares()), moeda(t.getValorTotalVendas()),
                moeda(t.getValorTotalComissao()), percentual(percentualMedio(t), 2, 2), moeda(t.getUmDozeAvos()),
                moeda(t.getValorTotalComissaoPreposto()));
    }

    private static BigDecimal percentualMedio(ResumoPrepostoResponse t) {
        return t.getValorTotalVendas().signum() == 0 ? null : ViagemResponse.percentual(t.getValorTotalComissaoPreposto(), t.getValorTotalVendas());
    }

    // ---------------------------------------------------------------- viagem

    public Arquivo viagem(Usuario usuario, String viagemId) {
        ViagemResponse v = viagemService.buscar(usuario.getId(), viagemId);
        PedidosViagemResponse pedidos = viagemService.pedidos(usuario.getId(), viagemId);
        boolean finalizada = v.getStatus() == StatusViagem.FINALIZADA && v.getDataFinalizacao() != null;
        long municipios = v.getRoteiro().stream().filter(m -> m != null && !m.isBlank()).count();

        List<Campo> campos = List.of(
                new Campo("Representante", usuario.getNomeCompleto()),
                new Campo("Status", finalizada ? "Finalizada em " + data(v.getDataFinalizacao()) : rotuloDoStatus(v.getStatus())),
                new Campo("Início", data(v.getDataInicio())),
                new Campo("Municípios", numero(municipios)));
        int quantos = pedidos.getQuantidadePedidos();
        List<Indicador> resumo = List.of(
                new Indicador("Lucro da viagem", moeda(v.getLucro()), null, "Comissão menos despesas"),
                new Indicador("Comissão total", moeda(v.getTotalComissao()), null, "De " + quantos(quantos, "pedido associado", "pedidos associados")),
                new Indicador("Despesas totais", moeda(v.getTotalDespesas()), null, quantos(v.getQuantidadeDespesas(), "registrada", "registradas")),
                new Indicador("% da comissão", percentual(v.getPercentualLucro(), 2, 2), null, "Quanto sobrou"));

        List<Bloco> blocos = new ArrayList<>();
        List<Campo> anotacoes = new ArrayList<>();
        if (municipios > 0) {
            anotacoes.add(new Campo("Roteiro", String.join(", ", v.getRoteiro())));
        }
        if (v.getObservacoes() != null) {
            anotacoes.add(new Campo("Observações", v.getObservacoes()));
        }
        if (!anotacoes.isEmpty()) {
            blocos.add(new Notas(null, anotacoes));
        }
        if (v.getQuantidadeDespesas() > 0) {
            blocos.add(new Lado(
                    despesas("Despesas por categoria", usuario, viagemId, Agrupamento.CATEGORIA, RelatorioDespesasResponse.Item::getNome),
                    despesas("Por forma de pagamento", usuario, viagemId, Agrupamento.FORMA_PAGAMENTO, i -> FORMAS_PAGAMENTO.getOrDefault(i.getChave(), "Não informado")),
                    0.5f));
        }
        long pares = pedidos.getPedidos().stream().mapToLong(p -> p.getQuantPares() == null ? 0 : p.getQuantPares()).sum();
        blocos.add(new Tabela("Pedidos associados", quantos(quantos, "pedido", "pedidos") + ", do mais recente para o mais antigo",
                List.of(Coluna.texto("Data", 83), Coluna.nome("Cliente", 152), Coluna.texto("Cidade", 122), Coluna.texto("Marca", 97),
                        Coluna.numero("Pares", 54), Coluna.numero("Valor do pedido", 98), Coluna.numero("Comissão", 92)),
                pedidos.getPedidos().stream().map(p -> List.of(data(p.getDataCadastro()), texto(p.getCliente()), cidade(p),
                        texto(p.getMarcaNome() == null ? "Sem marca" : p.getMarcaNome()), numero(p.getQuantPares() == null ? 0 : p.getQuantPares()),
                        moeda(p.getValorTotal()), moeda(p.getValorComissao()))).toList(),
                List.of("Total", "", "", "", numero(pares), moeda(pedidos.getValorTotalPedidos()), moeda(pedidos.getValorTotalComissao())), true));

        String datas = finalizada ? data(v.getDataInicio()) + " a " + data(v.getDataFinalizacao()) : "desde " + data(v.getDataInicio());
        return arquivo("viagem-" + v.getDataInicio(), new RelatorioPdf(v.getTitulo(), "Relatório de viagem · " + datas, campos, resumo, blocos));
    }

    // Acima de 10 grupos, os menores viram uma linha só: aqui não há tabela para mostrar o resto
    private Ranking despesas(String titulo, Usuario usuario, String viagemId, Agrupamento agrupamento,
                             Function<RelatorioDespesasResponse.Item, String> nome) {
        RelatorioDespesasResponse despesas = relatorioService.despesasAgrupadas(usuario.getId(), viagemId, agrupamento);
        List<Item> itens = new ArrayList<>(despesas.getGrupos().stream()
                .map(g -> item(nome.apply(g), g.getTotal(), despesas.getTotalDespesas())).toList());
        if (itens.size() > 10) {
            List<Item> menores = itens.subList(9, itens.size());
            Item outras = item("Outras " + menores.size(), menores.stream().map(Item::valor).reduce(BigDecimal.ZERO, BigDecimal::add), despesas.getTotalDespesas());
            menores.clear();
            itens.add(outras);
        }
        return new Ranking(titulo, null, itens, null, null);
    }

    private static String cidade(PedidoViagemResponse p) {
        boolean semUf = p.getEstado() == null || p.getEstado().isBlank();
        return semUf ? texto(p.getCidade()) : texto(p.getCidade()) + " - " + p.getEstado();
    }

    private static String rotuloDoStatus(StatusViagem status) {
        return status == StatusViagem.FINALIZADA ? "Finalizada" : "Em andamento";
    }

    // ---------------------------------------------------------------- lucro por viagem

    /** status null = todas. */
    public Arquivo viagens(Usuario usuario, PeriodoRelatorio periodo, StatusViagem status) {
        List<ViagemResponse> viagens = viagemService.listar(usuario.getId(), status, periodo.inicio(), periodo.fim()).stream()
                .sorted(Comparator.comparing(ViagemResponse::getLucro).reversed())
                .toList();
        BigDecimal vendas = somar(viagens, ViagemResponse::getTotalVendas);
        BigDecimal comissao = somar(viagens, ViagemResponse::getTotalComissao);
        BigDecimal despesas = somar(viagens, ViagemResponse::getTotalDespesas);
        BigDecimal lucro = somar(viagens, ViagemResponse::getLucro);
        String margem = percentual(ViagemResponse.percentual(lucro, comissao), 2, 2);
        long comLucro = viagens.stream().filter(v -> v.getLucro().signum() > 0).count();

        List<Campo> campos = List.of(
                new Campo("Representante", usuario.getNomeCompleto()),
                new Campo("Período", periodo.intervalo()),
                new Campo("Status", status == null ? "Todas" : status == StatusViagem.FINALIZADA ? "Finalizadas" : "Em andamento"),
                new Campo("Viagens com lucro", comLucro + " de " + viagens.size()));
        List<Indicador> resumo = List.of(
                new Indicador("Lucro das viagens", moeda(lucro), margem, "da comissão"),
                new Indicador("Total de vendas", moeda(vendas), null, "Nos pedidos associados"),
                new Indicador("Total de despesas", moeda(despesas), null, viagens.isEmpty() ? "Nenhuma viagem"
                        : "Média de " + moeda(despesas.divide(BigDecimal.valueOf(viagens.size()), 2, RoundingMode.HALF_UP))),
                new Indicador("Comissão total", moeda(comissao), null, quantos(viagens.size(), "viagem", "viagens")));

        List<Bloco> blocos = new ArrayList<>();
        if (!viagens.isEmpty()) {
            blocos.add(new Ranking("Qual viagem mais rendeu", "Lucro por viagem", viagens.stream()
                    .map(v -> new Item(v.getTitulo(), v.getLucro(), moeda(v.getLucro()), null)).toList(), null, null));
        }
        blocos.add(new Tabela("Detalhamento por viagem", "Do maior para o menor lucro",
                List.of(Coluna.nome("Viagem", 150), Coluna.texto("Início", 80), Coluna.texto("Status", 92), Coluna.numero("Vendas", 92),
                        Coluna.numero("Comissão", 86), Coluna.numero("Despesas", 80), Coluna.numero("% da comissão", 70), Coluna.numero("Lucro", 86)),
                viagens.stream().map(v -> List.of(v.getTitulo(), data(v.getDataInicio()), rotuloDoStatus(v.getStatus()), moeda(v.getTotalVendas()),
                        moeda(v.getTotalComissao()), moeda(v.getTotalDespesas()), percentual(v.getPercentualLucro(), 2, 2), moeda(v.getLucro()))).toList(),
                List.of("Total", "", "", moeda(vendas), moeda(comissao), moeda(despesas), margem, moeda(lucro)), true));
        if (!viagens.isEmpty()) {
            List<Campo> notas = new ArrayList<>(List.of(new Campo("Lucro", "Comissão dos pedidos associados menos as despesas da viagem.")));
            if (periodo.inicio() != null) {
                notas.add(new Campo("Período", "Entram as viagens que aconteceram em algum dia do período, com todos os seus pedidos e despesas."));
            }
            blocos.add(new Notas("Como ler os números", notas));
        }
        return arquivo("lucro-" + periodo.paraArquivo(), new RelatorioPdf("Lucro por viagem", periodo.texto(), campos, resumo, blocos));
    }

    private static BigDecimal somar(List<ViagemResponse> viagens, Function<ViagemResponse, BigDecimal> valor) {
        return viagens.stream().map(valor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    // ---------------------------------------------------------------- comum

    private static String texto(String valor) {
        return valor == null || valor.isBlank() ? SEM_VALOR : valor;
    }

    private static String data(LocalDateTime quando) {
        return FormatoBr.data(quando == null ? null : quando.toLocalDate());
    }

    private static String data(LocalDate dia) {
        return FormatoBr.data(dia);
    }

    private static String quantos(long quantidade, String um, String varios) {
        return numero(quantidade) + " " + (quantidade == 1 ? um : varios);
    }

    private Colunas evolucao(Usuario usuario, PeriodoRelatorio periodo, String prepostoId, Function<Ponto, BigDecimal> medida,
                             String complemento, float altura) {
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
        return new Colunas(evolucao.titulo(), evolucao.subtitulo() + complemento, evolucao.faixas().stream()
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
            return existe ? periodo.textoDoAnterior() : SEM_VALOR;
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
