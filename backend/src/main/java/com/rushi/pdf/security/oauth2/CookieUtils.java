package com.rushi.pdf.security.oauth2;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.ObjectInputFilter;
import java.io.ObjectInputStream;
import java.io.ObjectOutputStream;
import java.io.Serializable;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.Optional;

public final class CookieUtils {

    private static final String DEFAULT_SAME_SITE = "Lax";
    private static final ObjectInputFilter SAFE_OBJECT_FILTER = ObjectInputFilter.Config.createFilter(
            "maxdepth=10;org.springframework.security.oauth2.core.endpoint.*;java.base/*;java.util.*;!*"
    );

    private CookieUtils() {
    }

    public static Optional<Cookie> getCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) {
            return Optional.empty();
        }
        return Arrays.stream(request.getCookies())
                .filter(cookie -> name.equals(cookie.getName()))
                .findFirst();
    }

    public static void addCookie(
            HttpServletResponse response,
            String name,
            String value,
            int maxAgeSeconds,
            boolean secure
    ) {
        ResponseCookie cookie = ResponseCookie.from(name, value)
                .path("/")
                .httpOnly(true)
                .secure(secure)
                .sameSite(DEFAULT_SAME_SITE)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    public static void deleteCookie(HttpServletRequest request, HttpServletResponse response, String name) {
        if (request.getCookies() == null) {
            return;
        }

        Arrays.stream(request.getCookies())
                .filter(cookie -> name.equals(cookie.getName()))
                .forEach(cookie -> {
                    ResponseCookie deletedCookie = ResponseCookie.from(cookie.getName(), "")
                            .path("/")
                            .httpOnly(true)
                            .secure(request.isSecure())
                            .sameSite(DEFAULT_SAME_SITE)
                            .maxAge(Duration.ZERO)
                            .build();
                    response.addHeader(HttpHeaders.SET_COOKIE, deletedCookie.toString());
                });
    }

    public static String serialize(Object object) {
        if (!(object instanceof Serializable serializable)) {
            throw new IllegalArgumentException("Object must implement Serializable");
        }
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream();
             ObjectOutputStream out = new ObjectOutputStream(bos)) {
            out.writeObject(serializable);
            out.flush();
            return Base64.getUrlEncoder().encodeToString(bos.toByteArray());
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to serialize cookie payload.", ex);
        }
    }

    public static <T> T deserialize(Cookie cookie, Class<T> cls) {
        byte[] bytes;
        try {
            bytes = Base64.getUrlDecoder().decode(cookie.getValue());
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("Invalid cookie payload encoding.", ex);
        }

        try (ByteArrayInputStream bis = new ByteArrayInputStream(bytes);
             ObjectInputStream in = new ObjectInputStream(bis)) {
            in.setObjectInputFilter(SAFE_OBJECT_FILTER);
            Object deserialized = in.readObject();
            return cls.cast(deserialized);
        } catch (IOException | ClassNotFoundException ex) {
            throw new IllegalStateException("Failed to deserialize cookie payload.", ex);
        }
    }
}
