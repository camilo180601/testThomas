package com.ecommerce.config;

import com.ecommerce.security.AuthCookies;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI ecommerceOpenApi() {
        String scheme = "cookieAuth";
        return new OpenAPI()
                .info(new Info().title("E-commerce API")
                        .description("Gestión de productos, inventarios, órdenes, usuarios, reportes y auditoría. "
                                + "Para autenticarse ejecute POST /api/auth/login: la sesión queda en cookies HttpOnly "
                                + "y las demás operaciones de esta página la usan automáticamente.")
                        .version("1.0.0"))
                .addSecurityItem(new SecurityRequirement().addList(scheme))
                .components(new Components().addSecuritySchemes(scheme,
                        new SecurityScheme().type(SecurityScheme.Type.APIKEY).in(SecurityScheme.In.COOKIE)
                                .name(AuthCookies.ACCESS)));
    }
}
