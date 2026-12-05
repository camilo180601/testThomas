package com.ecommerce;

import java.util.Locale;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class EcommerceApplication {

    public static void main(String[] args) {
        // Mensajes de Bean Validation en español
        Locale.setDefault(Locale.forLanguageTag("es-CO"));
        SpringApplication.run(EcommerceApplication.class, args);
    }
}
