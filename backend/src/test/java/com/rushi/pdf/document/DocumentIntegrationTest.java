package com.rushi.pdf.document;

import com.fasterxml.jackson.databind.JsonNode;
import com.rushi.pdf.integration.IntegrationTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DocumentIntegrationTest extends IntegrationTestSupport {

    @Test
    void getDocuments_shouldReturnUnauthorized_whenNoAccessTokenProvided() throws Exception {
        mockMvc.perform(get("/api/v1/documents"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createAndListDocuments_shouldSucceed_forAuthenticatedUser() throws Exception {
        String accessToken = accessTokenFrom(registerDefaultUser());

        String createPayload = """
                {
                  "fileUrl": "https://storage.supabase.co/v1/object/public/docs/a.pdf",
                  "fileName": "a.pdf"
                }
                """;

        mockMvc.perform(post("/api/v1/documents")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fileUrl").value("https://storage.supabase.co/v1/object/public/docs/a.pdf"))
                .andExpect(jsonPath("$.lastPage").value(1))
                .andExpect(jsonPath("$.zoomLevel").value(1));

        mockMvc.perform(get("/api/v1/documents")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fileName").value("a.pdf"));

        assertThat(documentRepository.count()).isEqualTo(1);
    }

    @Test
    void saveState_shouldUpdateDocument_andRejectOtherUsers() throws Exception {
        String userOneToken = accessTokenFrom(registerDefaultUser());

        String createPayload = """
                {
                  "fileUrl": "https://storage.supabase.co/v1/object/public/docs/work.pdf",
                  "fileName": "work.pdf"
                }
                """;

        MvcResult createResult = mockMvc.perform(post("/api/v1/documents")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
        String documentId = created.get("id").asText();

        String savePayload = """
                {
                  "editingStateJson": "{\\\"annotations\\\":[],\\\"version\\\":2}",
                  "lastPage": 3,
                  "zoomLevel": 1.75
                }
                """;

        mockMvc.perform(put("/api/v1/documents/{documentId}/state", documentId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(savePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastPage").value(3))
                .andExpect(jsonPath("$.zoomLevel").value(1.75));

        String userTwoPayload = """
                {
                  "email": "second@example.com",
                  "password": "Password@123",
                  "fullName": "Second User"
                }
                """;

        MvcResult userTwoRegister = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(userTwoPayload))
                .andExpect(status().isCreated())
                .andReturn();

        String userTwoToken = accessTokenFrom(userTwoRegister);

        mockMvc.perform(put("/api/v1/documents/{documentId}/state", documentId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userTwoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(savePayload))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Document not found."));
    }
}
