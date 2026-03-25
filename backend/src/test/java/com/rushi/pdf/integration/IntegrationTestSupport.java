package com.rushi.pdf.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rushi.pdf.auth.repository.RefreshTokenRepository;
import com.rushi.pdf.auth.repository.UserRepository;
import com.rushi.pdf.document.repository.DocumentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles(resolver = IntegrationProfileResolver.class)
public abstract class IntegrationTestSupport {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected UserRepository userRepository;

    @Autowired
    protected RefreshTokenRepository refreshTokenRepository;

    @Autowired
    protected DocumentRepository documentRepository;

    @BeforeEach
    protected void cleanDatabase() {
        documentRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    protected MvcResult registerDefaultUser() throws Exception {
        String payload = """
                {
                  "email": "user@example.com",
                  "password": "Password@123",
                  "fullName": "Test User"
                }
                """;

        return mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();
    }

    protected String accessTokenFrom(MvcResult result) throws Exception {
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("accessToken").asText();
    }

    protected String refreshCookieFrom(MvcResult result) {
        String setCookie = result.getResponse().getHeader("Set-Cookie");
        if (setCookie == null) {
            return null;
        }
        int equalsIndex = setCookie.indexOf('=');
        if (equalsIndex < 0) {
            return null;
        }
        int semicolonIndex = setCookie.indexOf(';');
        int endIndex = semicolonIndex > equalsIndex ? semicolonIndex : setCookie.length();
        return setCookie.substring(equalsIndex + 1, endIndex);
    }
}
