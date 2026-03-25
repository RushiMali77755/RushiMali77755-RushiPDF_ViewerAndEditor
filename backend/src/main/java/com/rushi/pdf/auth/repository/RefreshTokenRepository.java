package com.rushi.pdf.auth.repository;

import com.rushi.pdf.auth.domain.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    void deleteByTokenHash(String tokenHash);

    @Modifying
    @Query("""
            delete from RefreshToken rt
            where rt.tokenHash = :tokenHash
              and rt.userId = :userId
              and rt.revokedAt is null
              and rt.expiresAt > :now
            """)
    int consumeActiveToken(
            @Param("tokenHash") String tokenHash,
            @Param("userId") UUID userId,
            @Param("now") Instant now
    );
}
