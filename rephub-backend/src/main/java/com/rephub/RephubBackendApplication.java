package com.rephub;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync // envio do e-mail de redefinição de senha fora da resposta
public class RephubBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(RephubBackendApplication.class, args);
	}

}
