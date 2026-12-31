package com.rephub.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.bson.Document;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import com.rephub.dto.PaginaPedidosResponse;
import com.rephub.dto.RelatorioPrepostosResponse;
import com.rephub.dto.ResumoPedidosResponse;
import com.rephub.dto.ResumoPrepostoResponse;
import com.rephub.exceptions.CampoInvalidoException;
import com.rephub.exceptions.RecursoNaoEncontradoException;
import com.rephub.exceptions.RegraNegocioException;
import com.rephub.models.Marca;
import com.rephub.models.Pedido;
import com.rephub.models.Preposto;
import com.rephub.models.Usuario;
import com.rephub.repositories.MarcaRepository;
import com.rephub.repositories.PedidoRepository;
import com.rephub.repositories.PrepostoRepository;
import com.rephub.repositories.UsuarioRepository;
import com.rephub.util.Dinheiro;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class PedidoService {
    private PedidoRepository pedidoRepository;
    private MarcaRepository marcaRepository;
    private UsuarioRepository usuarioRepository;
    private PrepostoRepository prepostoRepository;
    private ViagemService viagemService;
    private MongoTemplate mongoTemplate;

    public static final int TAMANHO_MAXIMO_PAGINA = 10;
    static final int MAXIMO_RECENTES = 20;
    private static final Sort MAIS_RECENTES = Sort.by(Sort.Direction.DESC, "dataCadastro", "id");
    // Limites da série: cada dia ou mês do período vira um ponto na resposta
    static final int MAXIMO_DIAS_SERIE = 100;
    static final int MAXIMO_MESES_SERIE = 120;

    /**
     * Uma página dos pedidos do usuário, do mais recente para o mais antigo. Dono, período e
     * busca são aplicados no MongoDB ANTES da paginação (skip/limit), então só a página
     * pedida é lida. A ordenação tem o id como desempate para que as páginas nunca repitam
     * nem omitam pedidos com a mesma data.
     *
     * - page: base 0 (negativo vira 0); size: limitado a TAMANHO_MAXIMO_PAGINA (10).
     * - busca: trecho do nome do cliente ou da marca (sem diferenciar maiúsculas).
     * - O resumo (totais) considera todos os pedidos do período, independentemente da busca.
     */
    public PaginaPedidosResponse listarPagina(String usuarioId, LocalDateTime inicio, LocalDateTime fim,
                                              String busca, int page, int size) {
        Criteria doPeriodo = criteriosDoPeriodo(usuarioId, inicio, fim);
        return paginar(comBusca(doPeriodo, usuarioId, busca), doPeriodo, page, size);
    }

    /**
     * Histórico de pedidos de um preposto do usuário, do mais recente para o mais antigo.
     * Preposto de outro usuário ou inexistente dá 404 (mesma regra de vincular). Período como em noPeriodo.
     */
    public PaginaPedidosResponse listarDoPreposto(String usuarioId, String prepostoId, LocalDate inicio, LocalDate fim,
                                                  int page, int size) {
        Criteria doPreposto = noPeriodo(criteriosDoPreposto(usuarioId, prepostoId), inicio, fim);
        return paginar(doPreposto, doPreposto, page, size);
    }

    /**
     * Totais dos pedidos do preposto no período (sem datas, todos), com a comissão dele. O 1/12 não segue
     * o período: é sempre o do ano atual inteiro, que zera na virada, ou o do ano anterior pesquisado
     * (o da data final).
     */
    public ResumoPrepostoResponse resumirPreposto(String usuarioId, String prepostoId, LocalDate inicio, LocalDate fim) {
        ResumoPrepostoResponse resumo = totalizar(
                buscarParaTotais(noPeriodo(criteriosDoPreposto(usuarioId, prepostoId), inicio, fim)));

        int anoAtual = LocalDate.now().getYear();
        int ano = fim == null ? anoAtual : Math.min(fim.getYear(), anoAtual);
        Criteria doAno = noPeriodo(Criteria.where("usuario.id").is(usuarioId).and("prepostoId").is(prepostoId),
                LocalDate.of(ano, 1, 1), LocalDate.of(ano, 12, 31));
        resumo.setUmDozeAvos(totalizar(buscarParaTotais(doAno)).getUmDozeAvos());
        return resumo;
    }

    /** Comissão de todo o histórico de cada preposto, numa consulta só; quem não tem pedido fica fora do mapa. */
    public Map<String, BigDecimal> comissaoPorPreposto(String usuarioId, Collection<String> prepostoIds) {
        return buscarParaTotais(Criteria.where("usuario.id").is(usuarioId).and("prepostoId").in(prepostoIds)).stream()
                .collect(Collectors.toMap(Pedido::getPrepostoId, Pedido::getValorComissaoPreposto, BigDecimal::add));
    }

    /**
     * Relatório de prepostos: totais por preposto e total geral dos pedidos do filtro.
     * prepostoId vazio = todos os prepostos (só pedidos com preposto). Ver criteriosDoRelatorio.
     */
    public RelatorioPrepostosResponse relatorioPrepostos(String usuarioId, String prepostoId, LocalDate inicio,
                                                         LocalDate fim) {
        List<Pedido> pedidos = buscarParaTotais(criteriosDoRelatorio(usuarioId, prepostoId, inicio, fim));
        Map<String, List<Pedido>> porPreposto = pedidos.stream().collect(Collectors.groupingBy(Pedido::getPrepostoId));

        Map<String, Preposto> prepostos = new HashMap<>();
        prepostoRepository.findAllById(porPreposto.keySet()).forEach(p -> prepostos.put(p.getId(), p));

        List<RelatorioPrepostosResponse.Linha> linhas = porPreposto.entrySet().stream()
                .map(e -> {
                    Preposto p = prepostos.get(e.getKey());
                    return new RelatorioPrepostosResponse.Linha(e.getKey(),
                            p != null ? p.getNome() : "Preposto removido", p != null && p.isAtivo(),
                            totalizar(e.getValue()));
                })
                .sorted(Comparator.comparing(RelatorioPrepostosResponse.Linha::nome, String.CASE_INSENSITIVE_ORDER))
                .toList();

        return new RelatorioPrepostosResponse(linhas, totalizar(pedidos));
    }

    /**
     * Pedidos do usuário somados por dia, mês ou ano, com ou sem preposto; prepostoId limita aos dele
     * (404 se não for do usuário). Datas inclusive; só ANO aceita ficar sem elas (todo o período).
     */
    public List<RelatorioPrepostosResponse.Ponto> serieDePedidos(String usuarioId, String prepostoId,
                                                                 RelatorioPrepostosResponse.Granularidade granularidade,
                                                                 LocalDate inicio, LocalDate fim) {
        Criteria criterios = prepostoId == null || prepostoId.isBlank()
                ? Criteria.where("usuario.id").is(usuarioId)
                : criteriosDoPreposto(usuarioId, prepostoId);
        criterios = noPeriodo(criterios, inicio, fim);
        validarTamanhoDaSerie(granularidade, inicio, fim);
        return serie(buscarParaTotais(criterios), granularidade, inicio, fim);
    }

    private void validarTamanhoDaSerie(RelatorioPrepostosResponse.Granularidade granularidade, LocalDate inicio,
                                       LocalDate fim) {
        if (granularidade == RelatorioPrepostosResponse.Granularidade.ANO) {
            return;
        }
        if (inicio == null) {
            throw new CampoInvalidoException("inicio", "Informe o início e o fim do período");
        }
        if (granularidade == RelatorioPrepostosResponse.Granularidade.DIA
                && ChronoUnit.DAYS.between(inicio, fim) >= MAXIMO_DIAS_SERIE) {
            throw new CampoInvalidoException("fim", "Por dia, o período vai até " + MAXIMO_DIAS_SERIE + " dias");
        }
        if (granularidade == RelatorioPrepostosResponse.Granularidade.MES
                && ChronoUnit.MONTHS.between(YearMonth.from(inicio), YearMonth.from(fim)) >= MAXIMO_MESES_SERIE) {
            throw new CampoInvalidoException("fim", "Por mês, o período vai até " + MAXIMO_MESES_SERIE + " meses");
        }
    }

    // Um ponto por dia/mês/ano do período, somado com totalizar (a soma dos pontos bate com o total geral).
    // periodo em ISO: 2026-11-03, 2026-11 ou 2026; períodos sem pedidos vêm zerados.
    private List<RelatorioPrepostosResponse.Ponto> serie(List<Pedido> pedidos,
                                                         RelatorioPrepostosResponse.Granularidade granularidade,
                                                         LocalDate inicio, LocalDate fim) {
        TreeMap<String, List<Pedido>> porPeriodo = pedidos.stream()
                .filter(p -> p.getDataCadastro() != null)
                .collect(Collectors.groupingBy(p -> chavePeriodo(p.getDataCadastro().toLocalDate(), granularidade),
                        TreeMap::new, Collectors.toList()));

        List<String> periodos = new ArrayList<>();
        switch (granularidade) {
            case DIA -> inicio.datesUntil(fim.plusDays(1)).forEach(d -> periodos.add(d.toString()));
            case MES -> {
                for (YearMonth m = YearMonth.from(inicio); !m.isAfter(YearMonth.from(fim)); m = m.plusMonths(1)) {
                    periodos.add(m.toString());
                }
            }
            case ANO -> {
                if (!porPeriodo.isEmpty()) {
                    int primeiro = Integer.parseInt(porPeriodo.firstKey());
                    int ultimo = Integer.parseInt(porPeriodo.lastKey());
                    for (int a = primeiro; a <= ultimo; a++) {
                        periodos.add(String.valueOf(a));
                    }
                }
            }
        }

        return periodos.stream().map(periodo -> {
            ResumoPrepostoResponse t = totalizar(porPeriodo.getOrDefault(periodo, List.of()));
            return new RelatorioPrepostosResponse.Ponto(periodo, t.getTotalPedidos(), t.getValorTotalVendas(),
                    t.getValorTotalComissao(), t.getValorTotalComissaoPreposto());
        }).toList();
    }

    private String chavePeriodo(LocalDate data, RelatorioPrepostosResponse.Granularidade granularidade) {
        return switch (granularidade) {
            case DIA -> data.toString();
            case MES -> YearMonth.from(data).toString();
            case ANO -> String.valueOf(data.getYear());
        };
    }

    /** Pedidos do relatório de prepostos, paginados, no mesmo filtro dos totais. */
    public PaginaPedidosResponse listarDoRelatorioPrepostos(String usuarioId, String prepostoId, LocalDate inicio,
                                                            LocalDate fim, int page, int size) {
        Criteria filtro = criteriosDoRelatorio(usuarioId, prepostoId, inicio, fim);
        return paginar(filtro, filtro, page, size);
    }

    /** Todos os pedidos do mesmo filtro, na mesma ordem da listagem, sem dividir em páginas (PDF). */
    public List<Pedido> pedidosDoRelatorioPrepostos(String usuarioId, String prepostoId, LocalDate inicio, LocalDate fim) {
        Query query = new Query(criteriosDoRelatorio(usuarioId, prepostoId, inicio, fim)).with(MAIS_RECENTES);
        // Sem a cópia do usuário em cada pedido: são todos os do período
        query.fields().include("dataCadastro", "cliente", "marca.id", "valorTotal", "prepostoId", "comissaoPrepostoPercentual");
        return enriquecer(mongoTemplate.find(query, Pedido.class));
    }

    /**
     * Filtros do relatório de prepostos, combinados (E):
     * - prepostoId: um preposto do usuário (404 se não for dele); vazio = qualquer pedido com preposto;
     * - inicio/fim (datas, inclusive): os dois juntos, fim >= inicio (senão 400); sem nenhum = todo o período.
     */
    private Criteria criteriosDoRelatorio(String usuarioId, String prepostoId, LocalDate inicio, LocalDate fim) {
        return noPeriodo(prepostoId == null || prepostoId.isBlank()
                ? Criteria.where("usuario.id").is(usuarioId).and("prepostoId").ne(null)
                : criteriosDoPreposto(usuarioId, prepostoId), inicio, fim);
    }

    public static void validarPeriodo(LocalDate inicio, LocalDate fim) {
        if ((inicio == null) != (fim == null)) {
            throw new CampoInvalidoException(inicio == null ? "inicio" : "fim", "Informe o início e o fim do período");
        }
        if (inicio != null && fim.isBefore(inicio)) {
            throw new CampoInvalidoException("fim", "O fim do período deve ser igual ou depois do início");
        }
    }

    private Criteria noPeriodo(Criteria criterios, LocalDate inicio, LocalDate fim) {
        validarPeriodo(inicio, fim);
        if (inicio != null) {
            return criterios.and("dataCadastro").gte(inicio.atStartOfDay()).lt(fim.plusDays(1).atStartOfDay());
        }
        return criterios;
    }

    // Só os campos que entram nos totais
    private List<Pedido> buscarParaTotais(Criteria criterios) {
        Query query = new Query(criterios);
        query.fields().include("quantPares", "valorTotal", "valorComissao", "prepostoId", "comissaoPrepostoPercentual",
                "dataCadastro");
        return mongoTemplate.find(query, Pedido.class);
    }

    // Em memória (não $group): a comissão do preposto é arredondada por pedido, igual ao exibido em cada um
    private ResumoPrepostoResponse totalizar(List<Pedido> pedidos) {
        long pares = 0;
        double vendas = 0;
        double comissao = 0;
        BigDecimal comissaoPreposto = BigDecimal.ZERO.setScale(2);
        for (Pedido p : pedidos) {
            pares += p.getQuantPares() != null ? p.getQuantPares() : 0;
            vendas += p.getValorTotal() != null ? p.getValorTotal() : 0;
            comissao += p.getValorComissao() != null ? p.getValorComissao() : 0;
            comissaoPreposto = comissaoPreposto.add(p.getValorComissaoPreposto());
        }

        return ResumoPrepostoResponse.builder()
                .totalPedidos(pedidos.size())
                .totalPares(pares)
                .valorTotalVendas(Dinheiro.deDouble(vendas))
                .valorTotalComissao(Dinheiro.deDouble(comissao))
                .valorTotalComissaoPreposto(comissaoPreposto)
                .umDozeAvos(Dinheiro.umDozeAvos(comissaoPreposto))
                .build();
    }

    private Criteria criteriosDoPreposto(String usuarioId, String prepostoId) {
        prepostoRepository.findByIdAndUsuarioId(prepostoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Preposto não encontrado"));
        return Criteria.where("usuario.id").is(usuarioId).and("prepostoId").is(prepostoId);
    }

    // Página dos pedidos filtrados + resumo sobre os critérios do resumo (que podem ignorar a busca)
    private PaginaPedidosResponse paginar(Criteria filtrados, Criteria doResumo, int page, int size) {
        int tamanho = Math.min(Math.max(size, 1), TAMANHO_MAXIMO_PAGINA);
        int pagina = Math.max(page, 0);

        long total = mongoTemplate.count(new Query(filtrados), Pedido.class);

        List<Pedido> pedidos = mongoTemplate.find(
                new Query(filtrados).with(PageRequest.of(pagina, tamanho, MAIS_RECENTES)), Pedido.class);

        int totalPaginas = (int) ((total + tamanho - 1) / tamanho);

        return PaginaPedidosResponse.builder()
                .content(enriquecer(pedidos))
                .page(pagina)
                .size(tamanho)
                .totalElements(total)
                .totalPages(totalPaginas)
                .first(pagina == 0)
                .last(pagina >= totalPaginas - 1)
                .resumo(resumir(doResumo))
                .build();
    }

    // Dono do pedido + período (o período só vale se início e fim forem informados)
    private Criteria criteriosDoPeriodo(String usuarioId, LocalDateTime inicio, LocalDateTime fim) {
        Criteria criterios = Criteria.where("usuario.id").is(usuarioId);
        if (inicio != null && fim != null) {
            criterios = criterios.and("dataCadastro").gte(inicio).lte(fim);
        }
        return criterios;
    }

    // Cliente OU marca. A marca é procurada pelo nome ATUAL (o nome copiado dentro do pedido
    // pode estar desatualizado se a marca foi renomeada) e o pedido é achado pelo id dela.
    private Criteria comBusca(Criteria doPeriodo, String usuarioId, String busca) {
        String termo = busca == null ? "" : busca.trim();
        if (termo.isEmpty()) {
            return doPeriodo;
        }

        Pattern padrao = Pattern.compile(Pattern.quote(termo), Pattern.CASE_INSENSITIVE);
        List<String> marcaIds = marcaRepository.findByUsuario_IdAndNomeContainingIgnoreCase(usuarioId, termo).stream()
                .map(Marca::getId)
                .collect(Collectors.toList());

        return new Criteria().andOperator(
                doPeriodo,
                new Criteria().orOperator(
                        Criteria.where("cliente").regex(padrao),
                        Criteria.where("marca.id").in(marcaIds)));
    }

    // Totais calculados pelo MongoDB (agregação), sem trazer os pedidos para a memória
    private ResumoPedidosResponse resumir(Criteria doPeriodo) {
        Aggregation agregacao = Aggregation.newAggregation(
                Aggregation.match(doPeriodo),
                Aggregation.group()
                        .count().as("totalPedidos")
                        .sum("quantPares").as("totalPares")
                        .sum("valorTotal").as("valorTotal")
                        .sum("valorComissao").as("valorComissao"));

        Document r = mongoTemplate.aggregate(agregacao, Pedido.class, Document.class).getUniqueMappedResult();

        return ResumoPedidosResponse.builder()
                .totalPedidos(numero(r, "totalPedidos").longValue())
                .totalPares(numero(r, "totalPares").longValue())
                .valorTotalVendas(Dinheiro.deDouble(numero(r, "valorTotal").doubleValue()))
                .valorTotalComissao(Dinheiro.deDouble(numero(r, "valorComissao").doubleValue()))
                .build();
    }

    private Number numero(Document documento, String campo) {
        Object valor = documento == null ? null : documento.get(campo);
        return valor instanceof Number n ? n : Integer.valueOf(0);
    }

    // Retorna os "limite" pedidos mais recentes do usuário, já ordenados pelo backend
    public List<Pedido> getPedidosRecentes(String usuarioId, int limite) {
        Pageable pageable = PageRequest.of(0, Math.min(Math.max(limite, 1), MAXIMO_RECENTES));
        return enriquecer(pedidoRepository.findByUsuario_IdOrderByDataCadastroDesc(usuarioId, pageable));
    }

    // Completa usuário, marca (resumida) e nome do preposto de cada pedido com UMA consulta por tipo,
    // em vez de uma consulta por pedido.
    private List<Pedido> enriquecer(List<Pedido> pedidos) {
        preencherPrepostoNome(pedidos);
        Set<String> usuarioIds = new HashSet<>();
        Set<String> marcaIds = new HashSet<>();
        for (Pedido pedido : pedidos) {
            if (pedido.getUsuario() != null && pedido.getUsuario().getId() != null) {
                usuarioIds.add(pedido.getUsuario().getId());
            }
            if (pedido.getMarca() != null && pedido.getMarca().getId() != null) {
                marcaIds.add(pedido.getMarca().getId());
            }
        }

        Map<String, Usuario> usuarios = new HashMap<>();
        if (!usuarioIds.isEmpty()) {
            usuarioRepository.findAllById(usuarioIds).forEach(u -> usuarios.put(u.getId(), u));
        }
        Map<String, Marca> marcas = new HashMap<>();
        if (!marcaIds.isEmpty()) {
            marcaRepository.findAllById(marcaIds).forEach(m -> marcas.put(m.getId(), m));
        }

        for (Pedido pedido : pedidos) {
            if (pedido.getUsuario() != null && pedido.getUsuario().getId() != null) {
                pedido.setUsuario(usuarios.get(pedido.getUsuario().getId()));
            }

            if (pedido.getMarca() != null && pedido.getMarca().getId() != null) {
                Marca marca = marcas.get(pedido.getMarca().getId());
                if (marca != null) {
                    Marca marcaResumida = new Marca();
                    marcaResumida.setId(marca.getId());
                    marcaResumida.setNome(marca.getNome());
                    pedido.setMarca(marcaResumida);
                } else {
                    pedido.setMarca(null);
                }
            }
        }

        return pedidos;
    }

    // Preposto inativo continua com o nome exibido; preposto apagado deixa o nome vazio
    public List<Pedido> preencherPrepostoNome(List<Pedido> pedidos) {
        Set<String> ids = pedidos.stream().map(Pedido::getPrepostoId).filter(id -> id != null)
                .collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return pedidos;
        }
        Map<String, String> nomes = new HashMap<>();
        prepostoRepository.findAllById(ids).forEach(p -> nomes.put(p.getId(), p.getNome()));
        pedidos.forEach(p -> p.setPrepostoNome(p.getPrepostoId() != null ? nomes.get(p.getPrepostoId()) : null));
        return pedidos;
    }

    public Pedido findById(String id) {
        return pedidoRepository.findById(id).orElse(null);
    }

    public Pedido createPedido(Pedido pedido) {
        if (pedido.getUsuario() != null && pedido.getUsuario().getId() != null) {
            Usuario usuario = usuarioRepository.findById(pedido.getUsuario().getId()).orElse(null);
            pedido.setUsuario(usuario);
        }

        if (pedido.getMarca() != null && pedido.getMarca().getId() != null) {
            String donoId = pedido.getUsuario() != null ? pedido.getUsuario().getId() : null;
            Marca marca = marcaRepository.findById(pedido.getMarca().getId())
                    .filter(m -> donoId != null && m.getUsuario() != null && donoId.equals(m.getUsuario().getId()))
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Marca não encontrada"));
            if (Boolean.FALSE.equals(marca.getAtiva())) {
                throw new RegraNegocioException("A marca está inativa. Reative-a para lançar novos pedidos.");
            }
            pedido.setMarca(marca);
        }

        String prepostoPedido = pedido.getPrepostoId();
        pedido.setPrepostoId(null); // pedido novo não tem preposto anterior: sempre valida
        aplicarPreposto(pedido, pedido.getUsuario() != null ? pedido.getUsuario().getId() : null,
                prepostoPedido, pedido.getComissaoPrepostoPercentual());

        if (pedido.getDataCadastro() == null) {
            pedido.setDataCadastro(LocalDateTime.now());
        }
        // Calculada aqui, nunca o valor que veio do cliente
        pedido.setValorComissao(Dinheiro.valorComissao(pedido.getValorTotal(), pedido.getComissaoPercentual()));

        return preencherPrepostoNome(List.of(pedidoRepository.save(pedido))).get(0);
    }

    public Pedido updatePedido(Pedido pedido) {
        if (pedido == null || pedido.getId() == null) {
            return null;
        }

        Pedido existingPedido = findById(pedido.getId());
        if (existingPedido == null) {
            return null;
        }

        if (pedido.getMarca() != null && pedido.getMarca().getId() != null) {
            String donoId = existingPedido.getUsuario() != null ? existingPedido.getUsuario().getId() : null;
            Marca marca = marcaRepository.findById(pedido.getMarca().getId())
                    .filter(m -> donoId != null && m.getUsuario() != null && donoId.equals(m.getUsuario().getId()))
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Marca não encontrada"));
            existingPedido.setMarca(marca);
        }

        if (pedido.getCliente() != null) {
            existingPedido.setCliente(pedido.getCliente());
        }

        if (pedido.getQuantPares() != null) {
            existingPedido.setQuantPares(pedido.getQuantPares());
        }

        if (pedido.getValorTotal() != null) {
            existingPedido.setValorTotal(pedido.getValorTotal());
        }

        if (pedido.getComissaoPercentual() != null) {
            existingPedido.setComissaoPercentual(pedido.getComissaoPercentual());
        }

        existingPedido.setValorComissao(
                Dinheiro.valorComissao(existingPedido.getValorTotal(), existingPedido.getComissaoPercentual()));

        if (pedido.getCondicaoPagamento() != null) {
            existingPedido.setCondicaoPagamento(pedido.getCondicaoPagamento());
        }

        if (pedido.getEstado() != null) {
            existingPedido.setEstado(pedido.getEstado());
        }

        if (pedido.getCidade() != null) {
            existingPedido.setCidade(pedido.getCidade());
        }

        if (pedido.getAnexoUrl() != null) {
            existingPedido.setAnexoUrl(pedido.getAnexoUrl());
        }

        // Diferente dos campos acima, prepostoId vazio não significa "manter": remove o vínculo
        aplicarPreposto(existingPedido,
                existingPedido.getUsuario() != null ? existingPedido.getUsuario().getId() : null,
                pedido.getPrepostoId(), pedido.getComissaoPrepostoPercentual());

        return preencherPrepostoNome(List.of(pedidoRepository.save(existingPedido))).get(0);
    }

    /**
     * Vincula, troca ou remove o preposto do pedido.
     * O preposto não tem comissão fixa: o percentual vem sempre no próprio pedido.
     * - vazio: remove o vínculo e o percentual;
     * - com preposto: o percentual é opcional (sem ele, a comissão do preposto vale zero);
     * - mesmo preposto: só atualiza o percentual (vale mesmo se o preposto foi inativado depois);
     * - novo preposto: precisa ser do dono (404) e estar ativo (409).
     */
    private void aplicarPreposto(Pedido pedido, String donoId, String prepostoId, BigDecimal percentual) {
        if (prepostoId == null || prepostoId.isBlank()) {
            pedido.setPrepostoId(null);
            pedido.setComissaoPrepostoPercentual(null);
            return;
        }
        if (prepostoId.equals(pedido.getPrepostoId())) {
            pedido.setComissaoPrepostoPercentual(percentual);
            return;
        }
        Preposto preposto = (donoId == null ? Optional.<Preposto>empty()
                : prepostoRepository.findByIdAndUsuarioId(prepostoId, donoId))
                .orElseThrow(() -> new RecursoNaoEncontradoException("Preposto não encontrado"));
        if (!preposto.isAtivo()) {
            throw new RegraNegocioException("Preposto inativo não pode ser vinculado a pedidos");
        }
        pedido.setPrepostoId(preposto.getId());
        pedido.setComissaoPrepostoPercentual(percentual);
    }

    public Pedido deletePedido(String id) {
        Pedido pedido = findById(id);
        if (pedido == null) {
            return null;
        }
        pedidoRepository.deleteById(id);
        // Remove a referência de qualquer viagem (a viagem guarda só o id do pedido)
        viagemService.desassociarPedidoExcluido(id);
        return pedido;
    }
}