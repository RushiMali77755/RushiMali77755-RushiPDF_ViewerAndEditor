package com.rushi.pdf.auth;

import com.rushi.pdf.auth.oauth.OAuth2SuccessHandler;
import com.rushi.pdf.integration.IntegrationTestSupport;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.Authentication;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oauth2Login;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(OAuthSuccessRedirectIntegrationTest.OAuthSuccessTestController.class)
class OAuthSuccessRedirectIntegrationTest extends IntegrationTestSupport {

    @Test
    void oauthSuccessRedirect_shouldNotIncludeAccessTokenInUrl_andShouldClearOAuthCookie() throws Exception {
        MvcResult result = mockMvc.perform(get("/test/oauth/success")
                        .cookie(new Cookie("oauth2_auth_request", "dummy"))
                        .with(oauth2Login().attributes(attributes -> {
                            attributes.put("provider", "google");
                            attributes.put("sub", "google-user-1");
                            attributes.put("email", "oauth.user@example.com");
                            attributes.put("name", "OAuth User");
                        })))
                .andExpect(status().is3xxRedirection())
                .andReturn();

        String location = result.getResponse().getHeader("Location");
        List<String> setCookies = result.getResponse().getHeaders("Set-Cookie");

        assertThat(location).isEqualTo("http://localhost:4200/auth/callback");
        assertThat(location).doesNotContain("accessToken").doesNotContain("expiresIn");
        assertThat(setCookies).anySatisfy(cookie -> assertThat(cookie)
                .contains("refresh_token=")
                .contains("HttpOnly"));
        assertThat(setCookies).anySatisfy(cookie -> assertThat(cookie)
                .contains("oauth2_auth_request=")
                .contains("Max-Age=0"));
    }

    @RestController
    static class OAuthSuccessTestController {

        private final OAuth2SuccessHandler successHandler;

        OAuthSuccessTestController(OAuth2SuccessHandler successHandler) {
            this.successHandler = successHandler;
        }

        @GetMapping("/test/oauth/success")
        public void oauthSuccess(
                Authentication authentication,
                HttpServletRequest request,
                HttpServletResponse response
        ) throws Exception {
            successHandler.onAuthenticationSuccess(request, response, authentication);
        }
    }
}
