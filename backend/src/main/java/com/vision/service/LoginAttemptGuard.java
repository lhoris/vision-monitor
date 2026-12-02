package com.vision.service;

import com.vision.exception.ApiException;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Bounds repeated failed login attempts in a single application instance. */
@Component
public class LoginAttemptGuard {
    private static final int MAX_FAILURES = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(1);
    private final Map<String, FailureState> failures = new ConcurrentHashMap<>();

    public void assertAllowed(String username) {
        FailureState state = failures.get(username);
        if (state == null) return;
        if (state.lockedUntil().isAfter(Instant.now())) {
            throw new ApiException("LOGIN_RATE_LIMITED", "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        failures.remove(username, state);
    }

    public void recordFailure(String username) {
        failures.compute(username, (key, current) -> {
            int count = current == null ? 1 : current.count() + 1;
            return new FailureState(count, count >= MAX_FAILURES ? Instant.now().plus(LOCK_DURATION) : Instant.MIN);
        });
    }

    public void recordSuccess(String username) { failures.remove(username); }

    private record FailureState(int count, Instant lockedUntil) { }
}
