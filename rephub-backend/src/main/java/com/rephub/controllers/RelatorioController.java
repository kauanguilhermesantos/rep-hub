package com.rephub.controllers;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.rephub.dto.RelatorioDespesasResponse;
import com.rephub.dto.RelatorioDespesasResponse.Agrupamento;
import com.rephub.dto.PaginaPedidosResponse;
import com.rephub.dto.RelatorioGeralResponse;
import com.rephub.dto.RelatorioPrepostosResponse;
import com.rephub.models.Usuario;
import com.rephub.services.PedidoService;
import com.rephub.services.RelatorioService;
import com.rephub.services.UsuarioService;

import lombok.AllArgsConstructor;

@RestController
@AllArgsConstructor
@RequestMapping("/api/relatorios")
public class RelatorioController {
    private final RelatorioService relatorioService;
    private final UsuarioService usuarioService;
    private final PedidoService pedidoService;

    // inicio/fim no formato yyyy-MM-dd (ex: 2026-01-31). Se omitidos, retorna tudo.
    @GetMapping
    public ResponseEntity<RelatorioGeralResponse> getRelatorio(
            Authentication authentication,
            @RequestParam(required = false) String inicio,
            @RequestParam(required = false) String fim
    ) {
        Usuario usuarioLogado = usuarioService.findByEmail(authentication.getName());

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
        Usuario usuario = authentication == null ? null : usuarioService.findByEmail(authentication.getName());
        if (usuario == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário não autenticado");
        }
        return ResponseEntity.ok(relatorioService.despesasAgrupadas(usuario.getId(), viagemId, agruparPor));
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

    private String usuarioId(Authentication authentication) {
        Usuario usuario = authentication == null ? null : usuarioService.findByEmail(authentication.getName());
        if (usuario == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário não autenticado");
        }
        return usuario.getId();
    }
}
