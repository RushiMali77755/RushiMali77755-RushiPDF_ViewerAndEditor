package com.rushi.pdf.auth.oauth;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class CustomOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final DefaultOAuth2UserService delegate = new DefaultOAuth2UserService();

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauth2User = delegate.loadUser(userRequest);
        String registrationId = userRequest.getClientRegistration().getRegistrationId().toLowerCase(Locale.ROOT);
        Map<String, Object> normalized = normalize(registrationId, oauth2User.getAttributes());
        Set<GrantedAuthority> authorities = Set.copyOf(oauth2User.getAuthorities());
        return new DefaultOAuth2User(authorities, normalized, "sub");
    }

    private Map<String, Object> normalize(String registrationId, Map<String, Object> attributes) {
        Map<String, Object> normalized = new HashMap<>();
        normalized.put("provider", registrationId);

        if ("google".equalsIgnoreCase(registrationId)) {
            normalized.put("sub", String.valueOf(attributes.get("sub")));
            normalized.put("email", attributes.get("email"));
            normalized.put("name", attributes.get("name"));
        } else if ("facebook".equalsIgnoreCase(registrationId)) {
            normalized.put("sub", String.valueOf(attributes.get("id")));
            normalized.put("email", attributes.get("email"));
            normalized.put("name", attributes.get("name"));
        } else if ("twitter".equalsIgnoreCase(registrationId)) {
            Object dataObj = attributes.get("data");
            if (dataObj instanceof Map<?, ?> dataMap) {
                normalized.put("sub", String.valueOf(dataMap.get("id")));
                normalized.put("name", dataMap.get("name"));
                normalized.put("email", dataMap.get("email"));
            } else {
                normalized.put("sub", String.valueOf(attributes.get("id")));
                normalized.put("name", attributes.get("name"));
                normalized.put("email", attributes.get("email"));
            }
        } else {
            normalized.put("sub", String.valueOf(attributes.getOrDefault("sub", attributes.get("id"))));
            normalized.put("email", attributes.get("email"));
            normalized.put("name", attributes.get("name"));
        }

        String providerId = toNonBlankString(normalized.get("sub"));
        String email = resolveEmail(registrationId, providerId, normalized.get("email"));
        normalized.put("email", email);

        return normalized;
    }

    private String resolveEmail(String provider, String providerId, Object rawEmail) {
        String email = toNonBlankString(rawEmail);
        if (email != null) {
            return email.toLowerCase(Locale.ROOT);
        }

        String normalizedProvider = provider == null ? "oauth" : provider.toLowerCase(Locale.ROOT);
        String rawProviderId = providerId == null ? "unknown" : providerId;
        String safeProviderId = rawProviderId.replaceAll("[^a-zA-Z0-9._-]", "_");
        return normalizedProvider + "_" + safeProviderId + "@oauth.local";
    }

    private String toNonBlankString(Object value) {
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value).trim();
        return text.isEmpty() || "null".equalsIgnoreCase(text) ? null : text;
    }
}
