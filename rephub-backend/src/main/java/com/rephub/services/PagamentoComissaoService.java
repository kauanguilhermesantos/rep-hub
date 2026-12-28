package com.rephub.services;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.bson.Document;
import org.bson.types.Decimal128;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import com.rephub.dto.AcertoPrepostoResponse;
import com.rephub.dto.PagamentoComissaoRequest;
import com.rephub.dto.PagamentoComissaoResponse;
import com.rephub.dto.PaginaPagamentosResponse;
import com.rephub.dto.PrepostoResponse;
import com.rephub.exceptions.CampoInvalidoException;
import com.rephub.exceptions.RecursoNaoEncontradoException;
import com.rephub.models.FormaPagamento;
import com.rephub.models.PagamentoComissao;
import com.rephub.models.Preposto;
import com.rephub.repositories.PrepostoRepository;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class PagamentoComissaoService {

    static final int TAMANHO_MAXIMO_PAGINA = 10;
    private static final Set<FormaPagamento> FORMAS_ACEITAS = Set.of(FormaPagamento.PIX, FormaPagamento.DINHEIRO,
            FormaPagamento.TRANSFERENCIA, FormaPagamento.OUTRO);
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    private PrepostoRepository prepostoRepository;
    private PedidoService pedidoService;
    private MongoTemplate mongoTemplate;

    /** Quanto o preposto ganhou, recebeu e ainda tem a receber, em todo o histórico. */
    public AcertoPrepostoResponse acerto(String usuarioId, String prepostoId) {
        buscarPreposto(usuarioId, prepostoId);
        BigDecimal comissao = pedidoService.comissaoPorPreposto(usuarioId, List.of(prepostoId))
                .getOrDefault(prepostoId, ZERO);
        Document pagos = somarPagos(doDono(usuarioId).and("prepostoId").is(prepostoId)).get(prepostoId);
        BigDecimal total = total(pagos);
        PagamentoComissao ultimo = pagos == null ? null : mongoTemplate.findOne(
                new Query(doDono(usuarioId).and("prepostoId").is(prepostoId)).with(maisRecentes()), PagamentoComissao.class);
        return new AcertoPrepostoResponse(comissao, total, comissao.subtract(total),
                pagos == null ? 0 : ((Number) pagos.get("quantidade")).longValue(),
                ultimo == null ? null : ultimo.getData());
    }

    /** Preenche o saldo de cada preposto da página com uma consulta de pedidos e uma de pagamentos. */
    public void preencherSaldos(String usuarioId, List<PrepostoResponse> prepostos) {
        Collection<String> ids = prepostos.stream().map(PrepostoResponse::getId).toList();
        Map<String, BigDecimal> comissoes = pedidoService.comissaoPorPreposto(usuarioId, ids);
        Map<String, Document> pagos = somarPagos(doDono(usuarioId).and("prepostoId").in(ids));
        prepostos.forEach(p -> p.setSaldo(comissoes.getOrDefault(p.getId(), ZERO).subtract(total(pagos.get(p.getId())))));
    }

    /** Pagamentos do preposto, do mais recente para o mais antigo. Datas inclusive; sem elas, todo o histórico. */
    public PaginaPagamentosResponse listar(String usuarioId, String prepostoId, LocalDate inicio, LocalDate fim,
                                           int page, int size) {
        buscarPreposto(usuarioId, prepostoId);
        PedidoService.validarPeriodo(inicio, fim);
        Criteria filtro = doDono(usuarioId).and("prepostoId").is(prepostoId);
        if (inicio != null) {
            filtro = filtro.and("data").gte(inicio).lte(fim);
        }
        int tamanho = Math.min(Math.max(size, 1), TAMANHO_MAXIMO_PAGINA);
        int pagina = Math.max(page, 0);

        Document soma = somarPagos(filtro).get(prepostoId);
        long quantidade = soma == null ? 0 : ((Number) soma.get("quantidade")).longValue();
        List<PagamentoComissaoResponse> conteudo = mongoTemplate
                .find(new Query(filtro).with(PageRequest.of(pagina, tamanho, maisRecentes())), PagamentoComissao.class)
                .stream().map(PagamentoComissaoResponse::from).toList();
        return new PaginaPagamentosResponse(conteudo, pagina, tamanho, quantidade,
                (int) ((quantidade + tamanho - 1) / tamanho), total(soma));
    }

    // synchronized: dois registros ao mesmo tempo leriam o mesmo saldo e pagariam a mais.
    // shortcut: a trava só vale dentro de uma instância; com mais de uma no ar, usar transação do MongoDB
    public synchronized PagamentoComissaoResponse registrar(String usuarioId, String prepostoId,
                                                            PagamentoComissaoRequest request) {
        validarFormaEData(buscarPreposto(usuarioId, prepostoId), request);
        BigDecimal saldo = acerto(usuarioId, prepostoId).saldo();
        if (saldo.signum() <= 0) {
            throw new CampoInvalidoException("valor", "Não há comissão a pagar");
        }
        if (request.getValor().compareTo(saldo) > 0) {
            throw new CampoInvalidoException("valor", "O valor não pode passar do que falta pagar (" + emReais(saldo) + ")");
        }

        PagamentoComissao pagamento = new PagamentoComissao();
        pagamento.setUsuarioId(usuarioId);
        pagamento.setPrepostoId(prepostoId);
        pagamento.setCriadoEm(LocalDateTime.now());
        return salvar(pagamento, request);
    }

    /**
     * O limite é o que falta pagar sem contar este pagamento. Se já houver pagamento a mais, o valor
     * pode ficar igual ou diminuir, nunca aumentar.
     */
    public synchronized PagamentoComissaoResponse editar(String usuarioId, String prepostoId, String id,
                                                         PagamentoComissaoRequest request) {
        Preposto preposto = buscarPreposto(usuarioId, prepostoId);
        PagamentoComissao pagamento = mongoTemplate.findOne(new Query(alvo(usuarioId, prepostoId, id)), PagamentoComissao.class);
        if (pagamento == null) {
            throw naoEncontrado();
        }
        validarFormaEData(preposto, request);
        BigDecimal limite = acerto(usuarioId, prepostoId).saldo().max(ZERO).add(pagamento.getValor());
        if (request.getValor().compareTo(limite) > 0) {
            throw new CampoInvalidoException("valor", "O valor não pode passar de " + emReais(limite));
        }
        return salvar(pagamento, request);
    }

    private static void validarFormaEData(Preposto preposto, PagamentoComissaoRequest request) {
        if (!FORMAS_ACEITAS.contains(request.getForma())) {
            throw new CampoInvalidoException("forma", "Forma de pagamento inválida");
        }
        if (preposto.getDataInicio() != null && request.getData().isBefore(preposto.getDataInicio())) {
            throw new CampoInvalidoException("data", "A data não pode ser anterior ao início do preposto");
        }
    }

    private PagamentoComissaoResponse salvar(PagamentoComissao pagamento, PagamentoComissaoRequest request) {
        pagamento.setValor(request.getValor().setScale(2));
        pagamento.setData(request.getData());
        pagamento.setForma(request.getForma());
        String observacao = request.getObservacao();
        pagamento.setObservacao(observacao == null || observacao.isBlank() ? null : observacao.trim());
        return PagamentoComissaoResponse.from(mongoTemplate.save(pagamento));
    }

    public synchronized void excluir(String usuarioId, String prepostoId, String id) {
        if (mongoTemplate.remove(new Query(alvo(usuarioId, prepostoId, id)), PagamentoComissao.class).getDeletedCount() == 0) {
            throw naoEncontrado();
        }
    }

    // Dono, preposto e id juntos: de outra conta ou inexistente dá o mesmo 404
    private static Criteria alvo(String usuarioId, String prepostoId, String id) {
        return doDono(usuarioId).and("prepostoId").is(prepostoId).and("id").is(id);
    }

    private static RecursoNaoEncontradoException naoEncontrado() {
        return new RecursoNaoEncontradoException("Pagamento não encontrado");
    }

    // Total e quantidade por preposto; quem não tem pagamento fica fora do mapa
    private Map<String, Document> somarPagos(Criteria filtro) {
        Aggregation agregacao = Aggregation.newAggregation(Aggregation.match(filtro),
                Aggregation.group("prepostoId").count().as("quantidade").sum("valor").as("total"));
        Map<String, Document> porPreposto = new HashMap<>();
        mongoTemplate.aggregate(agregacao, PagamentoComissao.class, Document.class)
                .forEach(d -> porPreposto.put(d.getString("_id"), d));
        return porPreposto;
    }

    private static BigDecimal total(Document soma) {
        return soma == null ? ZERO : soma.get("total", Decimal128.class).bigDecimalValue().setScale(2);
    }

    private Preposto buscarPreposto(String usuarioId, String prepostoId) {
        return prepostoRepository.findByIdAndUsuarioId(prepostoId, usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Preposto não encontrado"));
    }

    private static Criteria doDono(String usuarioId) {
        return Criteria.where("usuarioId").is(usuarioId);
    }

    private static Sort maisRecentes() {
        return Sort.by(Sort.Direction.DESC, "data").and(Sort.by(Sort.Direction.DESC, "id"));
    }

    // O Java separa "R$" do número com espaço que não quebra; aqui vai um espaço comum
    private static String emReais(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(Locale.of("pt", "BR")).format(valor).replace('\u00a0', ' ');
    }
}
