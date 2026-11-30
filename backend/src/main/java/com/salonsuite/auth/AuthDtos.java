package com.salonsuite.auth;

import com.salonsuite.user.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 6, message = "Password must be at least 6 characters")
            String password
    ) {
    }

    public record AuthResponse(
            String accessToken,
            String tokenType,
            long expiresIn,
            UserSummary user
    ) {
    }

    public record UserSummary(
            Long id,
            String name,
            String email,
            String role,
            Long branchId,
            String branchName,
            String avatarColor,
            String initials
    ) {
        public static UserSummary from(User user) {
            String initials = java.util.Arrays.stream(user.getName().trim().split("\\s+"))
                    .filter(part -> !part.isBlank())
                    .limit(2)
                    .map(part -> part.substring(0, 1).toUpperCase())
                    .collect(java.util.stream.Collectors.joining());
            return new UserSummary(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getRole().name(),
                    user.getBranch() == null ? null : user.getBranch().getId(),
                    user.getBranch() == null ? "All branches" : user.getBranch().getName(),
                    user.getAvatarColor(),
                    initials
            );
        }
    }
}
