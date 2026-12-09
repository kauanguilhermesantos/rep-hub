package com.rephub.services;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    // O link usa só a URL configurada, nunca dados da requisição (evita link apontando para outro site)
    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${app.email-remetente}")
    private String remetente;

    public void enviarRedefinicaoSenha(String destinatario, String token) {
        SimpleMailMessage mensagem = new SimpleMailMessage();
        mensagem.setFrom(remetente);
        mensagem.setTo(destinatario);
        mensagem.setSubject("RepHub - Redefinição de senha");
        mensagem.setText("""
                Olá!

                Recebemos um pedido para redefinir a senha da sua conta no RepHub.
                Para criar uma senha nova, acesse o link abaixo (válido por 30 minutos e por um único uso):

                %s/redefinir-senha?token=%s

                Se não foi você, ignore este e-mail: sua senha continua a mesma.
                """.formatted(frontendUrl.replaceAll("/+$", ""), token));
        mailSender.send(mensagem);
    }
}
