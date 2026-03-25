package com.rushi.pdf.auth.service;

import com.rushi.pdf.auth.AuthCookieProperties;
import com.rushi.pdf.auth.domain.AuthProvider;
import com.rushi.pdf.auth.domain.RefreshToken;
import com.rushi.pdf.auth.domain.User;
import com.rushi.pdf.auth.dto.AuthenticatedUserResponse;
import com.rushi.pdf.auth.dto.LoginRequest;
import com.rushi.pdf.auth.dto.RegisterRequest;
import com.rushi.pdf.auth.dto.TokenResponse;
import com.rushi.pdf.auth.repository.RefreshTokenRepository;
import com.rushi.pdf.auth.repository.UserRepository;
import com.rushi.pdf.common.exception.BadRequestException;
import com.rushi.pdf.common.exception.ConflictException;
import com.rushi.pdf.common.exception.UnauthorizedException;
import com.rushi.pdf.security.jwt.JwtTokenProvider;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthCookieProperties authCookieProperties;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            AuthCookieProperties authCookieProperties
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.authCookieProperties = authCookieProperties;
    }

    @Transactional
    public TokenResponse register(RegisterRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("Email is already registered.");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setProvider(AuthProvider.LOCAL);
        user.setEmailVerified(false);

        User savedUser = userRepository.save(user);
        log.info("Local registration succeeded for email={}, userId={}", maskEmail(savedUser.getEmail()), savedUser.getId());
        return createSession(savedUser, httpRequest, httpResponse);
    }

    @Transactional
    public TokenResponse login(LoginRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String normalizedEmail = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> {
                    log.warn("Local login failed: user not found for email={}", maskEmail(normalizedEmail));
                    return new UnauthorizedException("Invalid email or password.");
                });

        if (user.getProvider() != AuthProvider.LOCAL) {
            log.warn("Local login failed: email={} is linked to provider={}", maskEmail(normalizedEmail), user.getProvider());
            throw new UnauthorizedException("Please continue with your OAuth provider.");
        }
        if (user.getPasswordHash() == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            log.warn("Local login failed: invalid password for userId={}", user.getId());
            throw new UnauthorizedException("Invalid email or password.");
        }

        TokenResponse tokenResponse = createSession(user, httpRequest, httpResponse);
        log.info("Local login succeeded for userId={}", user.getId());
        return tokenResponse;
    }

    @Transactional
    public TokenResponse refresh(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String refreshTokenValue = readRefreshTokenCookie(httpRequest)
                .orElseThrow(() -> {
                    log.warn("Refresh token missing in request.");
                    return new UnauthorizedException("Refresh token is missing.");
                });

        UUID userId = extractUserIdFromRefreshToken(refreshTokenValue);
        String tokenHash = jwtTokenProvider.hashToken(refreshTokenValue);
        Instant now = Instant.now();

        int consumedRows = refreshTokenRepository.consumeActiveToken(tokenHash, userId, now);
        if (consumedRows == 0) {
            log.warn("Refresh token rejected: invalid, expired, revoked, or already rotated.");
            throw new UnauthorizedException("Refresh token is invalid or already used.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> {
                    log.warn("Refresh token user not found for userId={}", userId);
                    return new UnauthorizedException("User not found for token.");
                });

        TokenResponse tokenResponse = createSession(user, httpRequest, httpResponse);
        log.info("Refresh token rotation succeeded for userId={}", user.getId());
        return tokenResponse;
    }

    @Transactional
    public void logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        readRefreshTokenCookie(httpRequest).ifPresentOrElse(refreshTokenValue -> {
            String hashedToken = jwtTokenProvider.hashToken(refreshTokenValue);
            refreshTokenRepository.deleteByTokenHash(hashedToken);
            log.info("Logout completed and refresh token deleted.");
        }, () -> log.info("Logout requested without refresh token cookie."));

        clearRefreshTokenCookie(httpResponse);
    }

    @Transactional
    public TokenResponse handleOAuth2Login(
            String email,
            String fullName,
            AuthProvider provider,
            String providerId,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String normalizedEmail = normalizeEmail(email);
        Optional<User> existingUser = userRepository.findByEmailIgnoreCase(normalizedEmail);

        if (existingUser.isPresent()) {
            User existing = existingUser.get();
            if (existing.getProvider() == AuthProvider.LOCAL) {
                log.warn("OAuth login rejected: local account exists for email={}", maskEmail(normalizedEmail));
                throw new UnauthorizedException(
                        "This email is registered with password login. Please use email/password first."
                );
            }
            if (existing.getProvider() != provider) {
                log.warn(
                        "OAuth login rejected: provider mismatch for email={} expected={} actual={}",
                        maskEmail(normalizedEmail),
                        existing.getProvider(),
                        provider
                );
                throw new UnauthorizedException("Email is linked to a different OAuth provider.");
            }
            if (existing.getProviderId() != null && !existing.getProviderId().equals(providerId)) {
                log.warn("OAuth login rejected: provider id mismatch for userId={}", existing.getId());
                throw new UnauthorizedException("OAuth account details do not match.");
            }
        }

        User user = existingUser.orElseGet(() -> {
                    User newUser = new User();
                    newUser.setEmail(normalizedEmail);
                    newUser.setFullName(fullName == null ? "User" : fullName.trim());
                    newUser.setProvider(provider);
                    newUser.setProviderId(providerId);
                    newUser.setEmailVerified(true);
                    return userRepository.save(newUser);
                });

        if (user.getProviderId() == null) {
            user.setProviderId(providerId);
        }
        if (user.getProvider() != AuthProvider.LOCAL) {
            user.setProvider(provider);
        }
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
        }
        userRepository.save(user);

        TokenResponse tokenResponse = createSession(user, httpRequest, httpResponse);
        log.info("OAuth login succeeded for provider={} and userId={}", provider, user.getId());
        return tokenResponse;
    }

    private TokenResponse createSession(User user, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String accessToken = jwtTokenProvider.generateAccessToken(user);
        String refreshTokenValue = createRefreshTokenValue(user.getId());
        String refreshTokenHash = jwtTokenProvider.hashToken(refreshTokenValue);

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUserId(user.getId());
        refreshToken.setTokenHash(refreshTokenHash);
        refreshToken.setExpiresAt(Instant.now().plus(jwtTokenProvider.refreshTokenTtl()));
        refreshToken.setUserAgent(trimUserAgent(httpRequest.getHeader(HttpHeaders.USER_AGENT)));
        refreshToken.setIpAddress(resolveClientIp(httpRequest));
        refreshTokenRepository.save(refreshToken);

        setRefreshTokenCookie(httpResponse, refreshTokenValue, jwtTokenProvider.refreshTokenTtl());

        AuthenticatedUserResponse userResponse = new AuthenticatedUserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName()
        );
        return new TokenResponse(accessToken, "Bearer", jwtTokenProvider.accessTokenTtl().toSeconds(), userResponse);
    }

    private Optional<String> readRefreshTokenCookie(HttpServletRequest request) {
        if (request.getCookies() == null || request.getCookies().length == 0) {
            return Optional.empty();
        }
        return Arrays.stream(request.getCookies())
                .filter(cookie -> authCookieProperties.getRefreshCookieName().equals(cookie.getName()))
                .map(Cookie::getValue)
                .filter(value -> value != null && !value.isBlank())
                .findFirst();
    }

    private void setRefreshTokenCookie(HttpServletResponse response, String tokenValue, Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(authCookieProperties.getRefreshCookieName(), tokenValue)
                .httpOnly(true)
                .secure(authCookieProperties.isRefreshCookieSecure())
                .sameSite(resolveSameSite())
                .path("/")
                .maxAge(maxAge)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearRefreshTokenCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from(authCookieProperties.getRefreshCookieName(), "")
                .httpOnly(true)
                .secure(authCookieProperties.isRefreshCookieSecure())
                .sameSite(resolveSameSite())
                .path("/")
                .maxAge(Duration.ZERO)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new BadRequestException("Email is required.");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String trimUserAgent(String userAgent) {
        if (userAgent == null) {
            return null;
        }
        return userAgent.length() <= 512 ? userAgent : userAgent.substring(0, 512);
    }

    private String resolveSameSite() {
        String raw = authCookieProperties.getRefreshCookieSameSite();
        if (raw == null) {
            return "Lax";
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        String sameSite = switch (normalized) {
            case "strict" -> "Strict";
            case "none" -> "None";
            default -> "Lax";
        };

        if ("None".equals(sameSite) && !authCookieProperties.isRefreshCookieSecure()) {
            log.warn("Invalid cookie configuration: SameSite=None requires Secure=true. Falling back to Lax.");
            return "Lax";
        }

        return sameSite;
    }

    private String createRefreshTokenValue(UUID userId) {
        return userId + "." + jwtTokenProvider.generateRefreshTokenValue();
    }

    private UUID extractUserIdFromRefreshToken(String refreshTokenValue) {
        int separator = refreshTokenValue.indexOf('.');
        if (separator <= 0 || separator == refreshTokenValue.length() - 1) {
            log.warn("Rejected malformed refresh token.");
            throw new UnauthorizedException("Refresh token is invalid.");
        }

        String userIdPart = refreshTokenValue.substring(0, separator);
        try {
            return UUID.fromString(userIdPart);
        } catch (IllegalArgumentException ex) {
            log.warn("Rejected refresh token with invalid user id format.");
            throw new UnauthorizedException("Refresh token is invalid.");
        }
    }

    private String maskEmail(String email) {
        if (email == null || email.isBlank() || !email.contains("@")) {
            return "unknown";
        }
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String domain = parts[1];
        String maskedLocal = local.length() <= 2
                ? "*".repeat(local.length())
                : local.substring(0, 2) + "***";
        return maskedLocal + "@" + domain;
    }
}
