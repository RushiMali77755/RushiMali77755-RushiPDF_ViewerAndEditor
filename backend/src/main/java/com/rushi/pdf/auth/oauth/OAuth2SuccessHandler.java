package com.rushi.pdf.auth.oauth;

import com.rushi.pdf.auth.AuthCookieProperties;
import com.rushi.pdf.auth.domain.AuthProvider;
import com.rushi.pdf.auth.service.AuthService;
import com.rushi.pdf.security.oauth2.HttpCookieOAuth2AuthorizationRequestRepository;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;

@Component
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuth2SuccessHandler.class);
    private final AuthService authService;
    private final AuthCookieProperties authCookieProperties;
    private final HttpCookieOAuth2AuthorizationRequestRepository authorizationRequestRepository;

    public OAuth2SuccessHandler(
            AuthService authService,
            AuthCookieProperties authCookieProperties,
            HttpCookieOAuth2AuthorizationRequestRepository authorizationRequestRepository
    ) {
        this.authService = authService;
        this.authCookieProperties = authCookieProperties;
        this.authorizationRequestRepository = authorizationRequestRepository;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException, ServletException {
        authorizationRequestRepository.removeAuthorizationRequestCookies(request, response);
        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();
        String provider = stringOrNull(oAuth2User.getAttributes().get("provider"));
        String providerId = stringOrNull(oAuth2User.getAttributes().get("sub"));
        String email = stringOrNull(oAuth2User.getAttributes().get("email"));
        String fullName = stringOrNull(oAuth2User.getAttributes().get("name"));
        String resolvedProvider = provider == null ? "oauth" : provider;
        String resolvedProviderId = providerId == null ? "unknown" : providerId;
        String resolvedEmail = email;

        try {
            authService.handleOAuth2Login(
                    resolvedEmail,
                    fullName,
                    mapProvider(resolvedProvider),
                    resolvedProviderId,
                    request,
                    response
            );
        } catch (Exception ex) {
            log.warn(
                    "OAuth login post-processing failed for provider={}, error={}",
                    resolvedProvider,
                    ex.getMessage(),
                    ex
            );
            sendErrorRedirect(request, response, "oauth_login_failed");
            return;
        }

        log.info("OAuth login flow succeeded for provider={}", resolvedProvider);

        String redirectUrl = UriComponentsBuilder
                .fromUriString(authCookieProperties.getFrontendRedirectUri())
                .build(true)
                .toUriString();

        getRedirectStrategy().sendRedirect(request, response, redirectUrl);
    }

    private AuthProvider mapProvider(String provider) {
        if (provider == null) {
            return AuthProvider.LOCAL;
        }
        return switch (provider.toLowerCase()) {
            case "google" -> AuthProvider.GOOGLE;
            case "facebook" -> AuthProvider.FACEBOOK;
            case "twitter" -> AuthProvider.TWITTER;
            default -> AuthProvider.LOCAL;
        };
    }

    private String stringOrNull(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private void sendErrorRedirect(
            HttpServletRequest request,
            HttpServletResponse response,
            String reason
    ) throws IOException {
        String redirectUrl = UriComponentsBuilder
                .fromUriString(authCookieProperties.getFrontendRedirectUri())
                .queryParam("error", reason)
                .build(true)
                .toUriString();
        getRedirectStrategy().sendRedirect(request, response, redirectUrl);
    }
}
