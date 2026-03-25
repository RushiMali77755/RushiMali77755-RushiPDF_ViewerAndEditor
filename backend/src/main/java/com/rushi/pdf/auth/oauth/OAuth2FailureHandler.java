package com.rushi.pdf.auth.oauth;

import com.rushi.pdf.auth.AuthCookieProperties;
import com.rushi.pdf.security.oauth2.HttpCookieOAuth2AuthorizationRequestRepository;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;

@Component
public class OAuth2FailureHandler extends SimpleUrlAuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuth2FailureHandler.class);
    private final AuthCookieProperties authCookieProperties;
    private final HttpCookieOAuth2AuthorizationRequestRepository authorizationRequestRepository;

    public OAuth2FailureHandler(
            AuthCookieProperties authCookieProperties,
            HttpCookieOAuth2AuthorizationRequestRepository authorizationRequestRepository
    ) {
        this.authCookieProperties = authCookieProperties;
        this.authorizationRequestRepository = authorizationRequestRepository;
    }

    @Override
    public void onAuthenticationFailure(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException exception
    ) throws IOException, ServletException {
        authorizationRequestRepository.removeAuthorizationRequestCookies(request, response);
        log.warn("OAuth authorization failed: {}", exception.getMessage());
        String redirectUrl = UriComponentsBuilder
                .fromUriString(authCookieProperties.getFrontendRedirectUri())
                .queryParam("error", "oauth_authorization_failed")
                .build(true)
                .toUriString();
        getRedirectStrategy().sendRedirect(request, response, redirectUrl);
    }
}
