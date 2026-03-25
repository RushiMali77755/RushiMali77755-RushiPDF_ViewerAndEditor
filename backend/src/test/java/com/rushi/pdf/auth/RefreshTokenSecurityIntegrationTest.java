package com.rushi.pdf.auth;

import com.rushi.pdf.integration.IntegrationTestSupport;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RefreshTokenSecurityIntegrationTest extends IntegrationTestSupport {

    @Test
    void refresh_shouldRejectReusedRefreshToken() throws Exception {
        MvcResult registerResult = registerDefaultUser();
        String refreshToken = refreshCookieFrom(registerResult);

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("refresh_token", refreshToken)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("refresh_token", refreshToken)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Refresh token is invalid or already used."));
    }

    @Test
    void concurrentRefreshRequests_shouldAllowOnlyOneSuccess() throws Exception {
        MvcResult registerResult = registerDefaultUser();
        String refreshToken = refreshCookieFrom(registerResult);

        CountDownLatch startLatch = new CountDownLatch(1);
        ExecutorService executorService = Executors.newFixedThreadPool(2);
        Callable<Integer> refreshCall = () -> {
            startLatch.await(3, TimeUnit.SECONDS);
            return refreshStatus(refreshToken);
        };

        Future<Integer> first = executorService.submit(refreshCall);
        Future<Integer> second = executorService.submit(refreshCall);
        startLatch.countDown();

        int firstStatus = first.get(10, TimeUnit.SECONDS);
        int secondStatus = second.get(10, TimeUnit.SECONDS);
        executorService.shutdownNow();

        List<Integer> statuses = List.of(firstStatus, secondStatus);
        long successCount = statuses.stream().filter(status -> status == 200).count();
        long unauthorizedCount = statuses.stream().filter(status -> status == 401).count();

        assertThat(successCount).isEqualTo(1);
        assertThat(unauthorizedCount).isEqualTo(1);
        assertThat(refreshTokenRepository.count()).isEqualTo(1);
    }

    @Test
    void logout_shouldInvalidateRefreshToken_andClearCookieSession() throws Exception {
        MvcResult registerResult = registerDefaultUser();
        String refreshToken = refreshCookieFrom(registerResult);
        assertThat(refreshTokenRepository.count()).isEqualTo(1);

        MvcResult logoutResult = mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(new Cookie("refresh_token", refreshToken)))
                .andExpect(status().isOk())
                .andReturn();

        String logoutCookie = logoutResult.getResponse().getHeader("Set-Cookie");
        assertThat(logoutCookie).contains("refresh_token=").contains("Max-Age=0");
        assertThat(refreshTokenRepository.count()).isEqualTo(0);

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("refresh_token", refreshToken)))
                .andExpect(status().isUnauthorized());
    }

    private int refreshStatus(String refreshToken) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("refresh_token", refreshToken)))
                .andReturn()
                .getResponse()
                .getStatus();
    }
}
