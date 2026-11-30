package com.vision.controller;

import com.vision.config.AuthSessionInterceptor;
import com.vision.dto.AuthenticatedUserDto;
import com.vision.dto.MetadataQueryAdminDto;
import com.vision.dto.MetadataQueryAdminRequest;
import com.vision.service.MetadataQueryAdminService;
import com.vision.util.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import com.vision.exception.ApiException;

@RestController
@RequestMapping("/api/admin/metadata/queries")
@RequiredArgsConstructor
public class MetadataQueryAdminController {
    private final MetadataQueryAdminService service;

    @GetMapping
    public ApiResponse<List<MetadataQueryAdminDto>> list(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
            @RequestParam(required = false) String keyword, @RequestParam(required = false) String status) {
        return ApiResponse.success(service.list(requireActor(actor), keyword, status));
    }

    @GetMapping("/{queryCode}")
    public ApiResponse<MetadataQueryAdminDto> get(@RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
                                                   @PathVariable String queryCode) {
        return ApiResponse.success(service.get(requireActor(actor), requireQueryCode(queryCode)));
    }

    @PostMapping
    public ApiResponse<MetadataQueryAdminDto> create(@RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
                                                      @RequestBody MetadataQueryAdminRequest request) {
        return ApiResponse.success(service.create(requireActor(actor), request));
    }

    @PutMapping("/{queryCode}")
    public ApiResponse<MetadataQueryAdminDto> update(@RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
                                                      @PathVariable String queryCode, @RequestBody MetadataQueryAdminRequest request) {
        return ApiResponse.success(service.update(requireActor(actor), requireQueryCode(queryCode), request));
    }

    @PostMapping("/{queryCode}/activate")
    public ApiResponse<MetadataQueryAdminDto> activate(@RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
                                                        @PathVariable String queryCode) {
        return ApiResponse.success(service.setStatus(requireActor(actor), requireQueryCode(queryCode), true));
    }

    @PostMapping("/{queryCode}/deactivate")
    public ApiResponse<MetadataQueryAdminDto> deactivate(@RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
                                                          @PathVariable String queryCode) {
        return ApiResponse.success(service.setStatus(requireActor(actor), requireQueryCode(queryCode), false));
    }

    @PostMapping("/{queryCode}/delete")
    public ApiResponse<Void> delete(@RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto actor,
                                     @PathVariable String queryCode) {
        service.delete(requireActor(actor), requireQueryCode(queryCode));
        return ApiResponse.success(null);
    }

    private AuthenticatedUserDto requireActor(AuthenticatedUserDto actor) {
        if (actor == null) throw new ApiException("AUTH_REQUIRED", "Authentication is required");
        return actor;
    }

    private String requireQueryCode(String queryCode) {
        if (queryCode == null || queryCode.isBlank()) throw new ApiException("METADATA_QUERY_INVALID", "Query ID is required");
        return queryCode;
    }
}
