package com.vision.service;

import com.vision.dto.AuthenticatedUserDto;
import com.vision.entity.AuthSession;
import com.vision.entity.UserAccount;
import com.vision.repository.AuthSessionRepository;
import com.vision.repository.AuthorizationRepository;
import com.vision.repository.UserAuthorizationRepository;
import com.vision.repository.UserAccountRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Optional;

/** Persistent bearer sessions. Restarting the API does not invalidate active sessions. */
@Service
public class AuthSessionService {

    private static final Duration SESSION_TTL = Duration.ofHours(8);
    private static final String ACTIVE_STATUS = "N";
    private final UserAccountRepository userRepository;
    private final AuthorizationRepository authorizationRepository;
    private final UserAuthorizationRepository userAuthorizationRepository;
    private final AuthSessionRepository sessionRepository;
    private final SecureRandom secureRandom = new SecureRandom();
    private volatile byte[] sessionHashSecret;

    public AuthSessionService(
            UserAccountRepository userRepository,
            AuthorizationRepository authorizationRepository,
            UserAuthorizationRepository userAuthorizationRepository,
            AuthSessionRepository sessionRepository
    ) {
        this.userRepository = userRepository;
        this.authorizationRepository = authorizationRepository;
        this.userAuthorizationRepository = userAuthorizationRepository;
        this.sessionRepository = sessionRepository;
        this.sessionHashSecret = new byte[32];
        secureRandom.nextBytes(this.sessionHashSecret);
    }

    @Value("${vision.auth.session-hash-secret:}")
    void configureSessionHashSecret(String configuredSecret) {
        if (configuredSecret != null && !configuredSecret.isBlank()) {
            this.sessionHashSecret = configuredSecret.getBytes(StandardCharsets.UTF_8);
        }
    }

    @Transactional
    public String createSession(UserAccount user) {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        String token = "session-" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        LocalDateTime now = LocalDateTime.now();
        AuthSession session = new AuthSession();
        session.setUserId(user.getId());
        session.setTokenHash(hashToken(token));
        session.setExpiresTimestamp(now.plus(SESSION_TTL));
        session.setLastAccessedTimestamp(now);
        session.setCreatedTimestamp(now);
        session.setUpdatedTimestamp(now);
        sessionRepository.save(session);
        return token;
    }

    @Transactional(readOnly = true)
    public Optional<AuthenticatedUserDto> resolveUser(String token) {
        if (token == null || token.isBlank()) return Optional.empty();

        LocalDateTime now = LocalDateTime.now();
        Optional<AuthSession> session = sessionRepository
                .findByTokenHashAndDataEndStatusAndRevokedTimestampIsNullAndExpiresTimestampAfter(
                        hashToken(token), ACTIVE_STATUS, now);
        if (session.isEmpty()) return Optional.empty();

        AuthSession activeSession = session.get();
        // Authentication validation must remain read-only because parallel API requests
        // can resolve the same bearer session at the same time.

        return userRepository.findById(activeSession.getUserId())
                .filter(this::canLogin)
                .map(user -> AuthenticatedUserDto.from(user, isAdministrator(user)));
    }

    @Transactional
    public void revokeSession(String token) {
        if (token == null || token.isBlank()) return;

        sessionRepository.findByTokenHashAndDataEndStatusAndRevokedTimestampIsNull(
                        hashToken(token), ACTIVE_STATUS)
                .ifPresent(session -> {
                    LocalDateTime now = LocalDateTime.now();
                    session.setRevokedTimestamp(now);
                    session.setLastAccessedTimestamp(now);
                    session.setUpdatedTimestamp(now);
                    session.setDataEndStatus("Y");
                    session.setDataEndTimestamp(now);
                    sessionRepository.save(session);
                });
    }

    private String hashToken(String token) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(sessionHashSecret, "HmacSHA256"));
            byte[] digest = mac.doFinal(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte value : digest) hex.append(String.format("%02x", value));
            return hex.toString();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Session token hashing is not available", exception);
        }
    }

    private boolean isAdministrator(UserAccount user) {
        if (authorizationRepository == null || userAuthorizationRepository == null || user.getId() == null) {
            return "ADMIN".equalsIgnoreCase(user.getRole());
        }
        return userAuthorizationRepository.findAllByUserIdAndDataEndStatus(user.getId(), "N").stream()
                .map(link -> authorizationRepository.findById(link.getAuthId()).orElse(null))
                .anyMatch(auth -> auth != null
                        && "ADMIN".equalsIgnoreCase(auth.getCode())
                        && !"Y".equalsIgnoreCase(auth.getDataEndStatus()));
    }

    private boolean canLogin(UserAccount user) {
        boolean enabled = user.getEnabled() == null || user.getEnabled();
        String employmentStatus = user.getEmploymentStatus() == null ? "employed" : user.getEmploymentStatus();
        return enabled
                && "active".equalsIgnoreCase(user.getAccountStatus())
                && "employed".equalsIgnoreCase(employmentStatus)
                && !"Y".equalsIgnoreCase(user.getDataEndStatus());
    }

}
