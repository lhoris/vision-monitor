package com.vision.exception;

import com.vision.util.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.bind.MethodArgumentNotValidException;

/**
 * Global Exception Handler
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ApiResponse<Object>> handleApiException(ApiException ex) {
        return ResponseEntity
                .status(resolveStatus(ex.getCode()))
                .body(ApiResponse.error(ex.getCode(), ex.getMessage(), ex.getDetails()));
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(error -> error.getDefaultMessage() == null ? "Request validation failed" : error.getDefaultMessage())
                .orElse("Request validation failed");
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(ApiResponse.error("VALIDATION_ERROR", message));
    }

    private HttpStatus resolveStatus(String code) {
        return switch (code) {
            case "UNAUTHENTICATED", "AUTH_FAILED", "AUTH_REQUIRED", "LOGIN_PASSWORD_INVALID" -> HttpStatus.UNAUTHORIZED;
            case "FORBIDDEN", "ACCOUNT_DELETED", "ACCOUNT_PENDING", "ACCOUNT_REJECTED", "ACCOUNT_INACTIVE",
                 "ACCOUNT_LOCKED", "ACCOUNT_DISABLED", "ACCOUNT_ON_LEAVE", "ACCOUNT_RETIRED" -> HttpStatus.FORBIDDEN;
            case "USER_NOT_FOUND", "LOGIN_USERNAME_NOT_FOUND", "LAYOUT_NOT_FOUND", "CODE_NOT_FOUND", "CODE_DETAIL_NOT_FOUND" -> HttpStatus.NOT_FOUND;
            case "DUPLICATE_USERNAME", "DUPLICATE_CODE", "DUPLICATE_CODE_VALUE", "LAST_ADMIN_RISK", "SELF_LOCKOUT_RISK", "VERSION_CONFLICT", "USERNAME_IMMUTABLE" -> HttpStatus.CONFLICT;
            case "VALIDATION_ERROR", "CONFIRMATION_REQUIRED", "INVALID_LAYOUT" -> HttpStatus.UNPROCESSABLE_ENTITY;
            case "LOGIN_RATE_LIMITED" -> HttpStatus.TOO_MANY_REQUESTS;
            case "LAYOUT_SAVE_FAILED" -> HttpStatus.INTERNAL_SERVER_ERROR;
            case "RECORDING_UNAVAILABLE" -> HttpStatus.SERVICE_UNAVAILABLE;
            default -> HttpStatus.BAD_REQUEST;
        };
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Object>> handleGeneralException(Exception ex) {
        // Do not expose database, filesystem, or framework details to clients.
        // The exception should be recorded by the application's server logging pipeline.
        log.error("Unhandled API exception", ex);
        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.error("INTERNAL_ERROR", "An unexpected error occurred"));
    }

}
