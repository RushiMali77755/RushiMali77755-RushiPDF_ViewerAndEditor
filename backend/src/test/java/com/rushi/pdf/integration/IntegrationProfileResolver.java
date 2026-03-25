package com.rushi.pdf.integration;

import org.springframework.test.context.ActiveProfilesResolver;

public class IntegrationProfileResolver implements ActiveProfilesResolver {

    @Override
    public String[] resolve(Class<?> testClass) {
        String profile = System.getProperty("it.profile");
        if (profile == null || profile.isBlank()) {
            profile = "test";
        }
        return new String[]{profile};
    }
}
