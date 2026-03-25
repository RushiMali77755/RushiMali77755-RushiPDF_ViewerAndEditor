package com.rushi.pdf.auth;

import com.rushi.pdf.integration.IntegrationTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;

@TestPropertySource(properties = {
        "app.auth.refresh-cookie-secure=true",
        "app.auth.refresh-cookie-same-site=None"
})
class AuthCookiePolicyIntegrationTest extends IntegrationTestSupport {

    @Test
    void register_shouldSetRefreshCookieWithHttpOnlySecureAndSameSiteNone() throws Exception {
        MvcResult registerResult = registerDefaultUser();
        String setCookie = registerResult.getResponse().getHeader("Set-Cookie");

        assertThat(setCookie)
                .contains("refresh_token=")
                .contains("HttpOnly")
                .contains("Secure")
                .contains("SameSite=None");
    }
}
