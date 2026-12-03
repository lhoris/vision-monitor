package com.vision.service;

import com.vision.exception.ApiException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LoginAttemptGuardTest {

    @Test
    void blocksTheSixthAttemptAfterFiveFailures() {
        LoginAttemptGuard guard = new LoginAttemptGuard();

        for (int attempt = 0; attempt < 5; attempt++) {
            guard.recordFailure("tester");
        }

        assertThrows(ApiException.class, () -> guard.assertAllowed("tester"));
    }

    @Test
    void successfulLoginClearsTheFailureWindow() {
        LoginAttemptGuard guard = new LoginAttemptGuard();
        guard.recordFailure("tester");
        guard.recordSuccess("tester");

        assertDoesNotThrow(() -> guard.assertAllowed("tester"));
    }
}
