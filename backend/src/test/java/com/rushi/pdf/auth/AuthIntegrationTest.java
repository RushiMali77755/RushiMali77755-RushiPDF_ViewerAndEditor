package com.rushi.pdf.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.rushi.pdf.auth.domain.RefreshToken;
import com.rushi.pdf.integration.IntegrationTestSupport;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthIntegrationTest extends IntegrationTestSupport {

    @Test
    void register_shouldCreateUser_andIssueAccessTokenAndRefreshCookie() throws Exception {
        MvcResult result = registerDefaultUser();

        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        String setCookie = result.getResponse().getHeader("Set-Cookie");

        assertThat(body.get("accessToken").asText()).isNotBlank();
        assertThat(body.get("tokenType").asText()).isEqualTo("Bearer");
        assertThat(body.get("user").get("email").asText()).isEqualTo("user@example.com");
        assertThat(setCookie).contains("refresh_token=").contains("HttpOnly");
        assertThat(userRepository.count()).isEqualTo(1);
        assertThat(refreshTokenRepository.count()).isEqualTo(1);
    }

    @Test
    void login_shouldAuthenticateExistingUser_andIssueNewSession() throws Exception {
        registerDefaultUser();

        String payload = """
                {
                  "email": "user@example.com",
                  "password": "Password@123"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"));

        assertThat(refreshTokenRepository.count()).isEqualTo(2);
    }

    @Test
    void refresh_shouldRotateRefreshToken_andDeletePreviousToken() throws Exception {
        MvcResult registerResult = registerDefaultUser();
        String refreshCookie = refreshCookieFrom(registerResult);

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("refresh_token", refreshCookie)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"));

        List<RefreshToken> tokens = refreshTokenRepository.findAll();
        long activeTokens = tokens.stream().filter(RefreshToken::isActive).count();
        long revokedTokens = tokens.stream().filter(token -> token.getRevokedAt() != null).count();

        assertThat(tokens).hasSize(1);
        assertThat(activeTokens).isEqualTo(1);
        assertThat(revokedTokens).isEqualTo(0);
    }

    @Test
    void refresh_shouldReturnUnauthorized_whenCookieMissing() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Refresh token is missing."));
    }
}
