package com.rephub.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class LoginResponse {
    // Os tokens não vão no corpo: chegam em cookies HttpOnly (CookiesAutenticacao)
    private String id;
    private String nomeCompleto;
    private String email;
}