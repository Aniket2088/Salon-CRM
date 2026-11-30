package com.salonsuite.auth;

import com.salonsuite.security.JwtService;
import com.salonsuite.user.User;
import com.salonsuite.user.UserRepository;
import java.time.Instant;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final TokenService tokenService;

    public AuthService(
            AuthenticationManager authenticationManager,
            UserRepository userRepository,
            JwtService jwtService,
            TokenService tokenService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.tokenService = tokenService;
    }

    public record AuthResult(
            String accessToken,
            long expiresIn,
            AuthDtos.UserSummary user,
            String refreshToken,
            Instant refreshExpiresAt
    ) {
    }

    @Transactional
    public AuthResult login(AuthDtos.LoginRequest request, String userAgent) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email().trim(), request.password()));

        User user = userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("Authenticated user disappeared"));

        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        return issueFor(user, userAgent);
    }

    @Transactional
    public AuthResult refresh(String rawRefreshToken, String userAgent) {
        RefreshToken stored = tokenService.consume(rawRefreshToken);
        User user = stored.getUser();
        return issueFor(user, userAgent);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            tokenService.revoke(rawRefreshToken);
        }
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserSummary currentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> com.salonsuite.common.exception.ApiException.unauthorized("Account not found."));
        return AuthDtos.UserSummary.from(user);
    }

    private AuthResult issueFor(User user, String userAgent) {
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), user.getRole().name());
        TokenService.IssuedToken refresh = tokenService.issue(user, userAgent);
        return new AuthResult(
                accessToken,
                jwtService.accessTokenSeconds(),
                AuthDtos.UserSummary.from(user),
                refresh.rawToken(),
                refresh.expiresAt()
        );
    }
}
