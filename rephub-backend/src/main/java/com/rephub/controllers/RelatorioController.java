package com.rephub.controllers;

import com.rephub.security.UsuarioAutenticado;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.rephub.dto.RelatorioDespesasResponse;
import com.rephub.dto.RelatorioDespesasResponse.Agrupamento;
import com.rephub.dto.PaginaPedidosResponse;
import com.rephub.dto.RelatorioGeralResponse;
import com.rephub.dto.RelatorioPrepostosResponse;
import com.rephub.models.StatusViagem;
import com.rephub.models.Usuario;
import com.rephub.pdf.PeriodoRelatorio;
import com.rephub.services.PedidoService;
import com.rephub.services.RelatorioPdfService;
import com.rephub.services.RelatorioService;

import lombok.AllArgsConstructor;

@RestController
@AllArgsConstructor
@RequestMapping("/api/relatorios")
public class RelatorioController {
    private final RelatorioService relatorioService;
    private final PedidoService pedidoService;
    private final RelatorioPdfService relatorioPdfService;

    // inicio/fim no formato yyyy-MM-dd (ex: 2026-01-31). Se omitidos, retorna tudo.
    @GetMapping
    public ResponseEntity<RelatorioGeralResponse> getRelatorio(
            Authentication authentication,
            @RequestParam(required = false) String inicio,
            @RequestParam(required = false) String fim
    ) {
        Usuario usuarioLogado = UsuarioAutenticado.de(authentication);

        LocalDateTime dataInicio = inicio != null ? LocalDate.parse(inicio).atStartOfDay() : null;
        LocalDateTime dataFim = fim != null ? LocalDate.parse(fim).atTime(LocalTime.MAX) : null;

        return ResponseEntity.ok(relatorioService.gerarRelatorio(usuarioLogado.getId(), dataInicio, dataFim));
    }

    // Despesas de uma viagem agrupadas: agruparPor = FORMA_PAGAMENTO (padrão) ou CATEGORIA
    @GetMapping("/despesas")
    public ResponseEntity<RelatorioDespesasResponse> despesasAgrupadas(
            Authentication authentication,
            @RequestParam String viagemId,
            @RequestParam(defaultValue = "FORMA_PAGAMENTO") Agrupamento agruparPor
    ) {
        return ResponseEntity.ok(relatorioService.despesasAgrupadas(usuarioId(authentication), viagemId, agruparPor));
    }

    // Despesas por categoria das viagens que aconteceram em algum dia do período; sem datas, de todas
    @GetMapping("/viagens/despesas")
    public ResponseEntity<RelatorioDespesasResponse> despesasDasViagens(
            Authentication authentication,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim
    ) {
        return ResponseEntity.ok(relatorioService.despesasDasViagens(usuarioId(authentication), inicio, fim));
    }

    // Totais por preposto, total geral e série do gráfico. Filtros opcionais e combinados: prepostoId
    // (vazio = todos) e inicio/fim (yyyy-MM-dd, os dois juntos). Preposto de outro usuário dá 404.
    @GetMapping("/prepostos")
    public ResponseEntity<RelatorioPrepostosResponse> prepostos(
            Authentication authentication,
            @RequestParam(required = false) String prepostoId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim
    ) {
        return ResponseEntity.ok(pedidoService.relatorioPrepostos(usuarioId(authentication), prepostoId, inicio, fim));
    }

    // Pedidos somados por DIA (até 100 dias), MES (até 120 meses) ou ANO, para os gráficos no tempo.
    // Sem prepostoId entram todos os pedidos do usuário; as datas só são opcionais em ANO.
    @GetMapping("/serie")
    public ResponseEntity<List<RelatorioPrepostosResponse.Ponto>> serie(
            Authentication authentication,
            @RequestParam RelatorioPrepostosResponse.Granularidade granularidade,
            @RequestParam(required = false) String prepostoId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim
    ) {
        return ResponseEntity.ok(
                pedidoService.serieDePedidos(usuarioId(authentication), prepostoId, granularidade, inicio, fim));
    }

    // Pedidos do relatório de prepostos, paginados (mais recente primeiro), com os mesmos filtros
    @GetMapping("/prepostos/pedidos")
    public ResponseEntity<PaginaPedidosResponse> pedidosDosPrepostos(
            Authentication authentication,
            @RequestParam(required = false) String prepostoId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(pedidoService.listarDoRelatorioPrepostos(
                usuarioId(authentication), prepostoId, inicio, fim, page, size));
    }

    // PDFs: periodo é o id do filtro da tela (mes, 30d, datas...); inicio/fim só faltam em "tudo".
    // marcaId vazio = todas; marca de outro usuário dá 404.
    @GetMapping("/marcas/pdf")
    public ResponseEntity<byte[]> marcasPdf(
            Authentication authentication,
            @RequestParam String periodo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(required = false) String marcaId
    ) {
        return pdf(relatorioPdfService.marcas(UsuarioAutenticado.de(authentication),
                new PeriodoRelatorio(periodo, inicio, fim), marcaId));
    }

    @GetMapping("/prepostos/pdf")
    public ResponseEntity<byte[]> prepostosPdf(
            Authentication authentication,
            @RequestParam String periodo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(required = false) String prepostoId
    ) {
        return pdf(relatorioPdfService.prepostos(UsuarioAutenticado.de(authentication),
                new PeriodoRelatorio(periodo, inicio, fim), prepostoId));
    }

    @GetMapping("/viagens/{id}/pdf")
    public ResponseEntity<byte[]> viagemPdf(Authentication authentication, @PathVariable String id) {
        return pdf(relatorioPdfService.viagem(UsuarioAutenticado.de(authentication), id));
    }

    // Lucro por viagem: status vazio = todas
    @GetMapping("/viagens/pdf")
    public ResponseEntity<byte[]> viagensPdf(
            Authentication authentication,
            @RequestParam String periodo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(required = false) StatusViagem status
    ) {
        return pdf(relatorioPdfService.viagens(UsuarioAutenticado.de(authentication),
                new PeriodoRelatorio(periodo, inicio, fim), status));
    }

    private static ResponseEntity<byte[]> pdf(RelatorioPdfService.Arquivo arquivo) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(arquivo.nome()).build().toString())
                .body(arquivo.conteudo());
    }

    private String usuarioId(Authentication authentication) {
        return UsuarioAutenticado.de(authentication).getId();
    }
}
