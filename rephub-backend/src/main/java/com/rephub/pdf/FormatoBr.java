package com.rephub.pdf;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Números e datas como a tela mostra. */
public final class FormatoBr {

    public static final String SEM_VALOR = "—";
    private static final Locale BRASIL = Locale.of("pt", "BR");
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private FormatoBr() {
    }

    public static String moeda(BigDecimal valor) {
        BigDecimal v = valor.setScale(2, RoundingMode.HALF_UP);
        return (v.signum() < 0 ? "-" : "") + "R$ " + decimal(v.abs(), 2, 2);
    }

    public static String numero(long valor) {
        return decimal(BigDecimal.valueOf(valor), 0, 0);
    }

    /** Recebe o percentual já multiplicado por 100; null (sem base para dividir) vira "—". */
    public static String percentual(BigDecimal valor, int minCasas, int maxCasas) {
        return valor == null ? SEM_VALOR : decimal(valor, minCasas, maxCasas) + "%";
    }

    public static String data(LocalDate data) {
        return data == null ? SEM_VALOR : DATA.format(data);
    }

    static String decimal(BigDecimal valor, int minCasas, int maxCasas) {
        DecimalFormat formato = new DecimalFormat("#,##0", DecimalFormatSymbols.getInstance(BRASIL));
        formato.setMinimumFractionDigits(minCasas);
        formato.setMaximumFractionDigits(maxCasas);
        formato.setRoundingMode(RoundingMode.HALF_UP);
        return formato.format(valor);
    }
}
