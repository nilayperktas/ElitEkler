package com.elitekler.backend.security;

import com.google.auth.oauth2.AccessToken;
import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class SecurityConfig {
    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http, FirebaseAuth firebase, @Value("${app.firebase.admin-uid}") String adminUid) throws Exception {
        return http
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, error) -> reject(response, 401, "Sign in to continue."))
                .accessDeniedHandler((request, response, error) -> reject(response, 403, "Admin access is required.")))
            .authorizeHttpRequests(routes -> routes
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/branches", "/api/branches/*/menu",
                    "/api/products/*/questions").permitAll()
                .requestMatchers("/api/**").authenticated()
                .anyRequest().denyAll())
            .addFilterBefore(new OncePerRequestFilter() {
                @Override
                protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                    throws ServletException, IOException {
                    String header = request.getHeader(HttpHeaders.AUTHORIZATION);
                    if (header != null && header.startsWith("Bearer ")) {
                        try {
                            String uid = firebase.verifyIdToken(header.substring(7), true).getUid();
                            String role = uid.equals(adminUid) ? "ROLE_ADMIN" : "ROLE_CUSTOMER";
                            SecurityContextHolder.getContext().setAuthentication(
                                UsernamePasswordAuthenticationToken.authenticated(uid, null, List.of(new SimpleGrantedAuthority(role))));
                        } catch (FirebaseAuthException | IllegalArgumentException error) {
                            reject(response, 401, "Your session is invalid. Sign in again.");
                            return;
                        }
                    }
                    chain.doFilter(request, response);
                }
            }, AnonymousAuthenticationFilter.class)
            .build();
    }

    private static void reject(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }

    // Firebase connection and the two local demo accounts.
    @Bean(destroyMethod = "delete")
    FirebaseApp firebaseApp(@Value("${app.firebase.project-id}") String projectId) throws IOException {
        boolean emulator = isLocalEmulator(projectId);
        GoogleCredentials credentials = emulator
            ? GoogleCredentials.create(new AccessToken("owner", Date.from(Instant.ofEpochSecond(4_102_444_800L))))
            : GoogleCredentials.getApplicationDefault();
        return FirebaseApp.initializeApp(FirebaseOptions.builder()
            .setProjectId(projectId)
            .setCredentials(credentials)
            .build());
    }

    @Bean
    FirebaseAuth firebaseAuth(FirebaseApp app) {
        return FirebaseAuth.getInstance(app);
    }

    @Bean
    ApplicationRunner localDemoAccounts(FirebaseAuth auth, @Value("${app.firebase.project-id}") String projectId) {
        return args -> {
            if (!isLocalEmulator(projectId)) return;
            createDemoAccount(auth, "elitekler-demo-admin", "admin@elitekler.test", "EklerAdmin2026!");
            createDemoAccount(auth, "elitekler-demo-customer", "customer@elitekler.test", "EklerCustomer2026!");
        };
    }

    private static boolean isLocalEmulator(String projectId) {
        String host = System.getenv("FIREBASE_AUTH_EMULATOR_HOST");
        if (host == null || host.isBlank()) return false;
        if (!host.equals("127.0.0.1:9099") || !projectId.equals("demo-elit-ekler")) {
            throw new IllegalStateException("The Firebase emulator is only supported with the local demo project.");
        }
        return true;
    }

    private static void createDemoAccount(FirebaseAuth auth, String uid, String email, String password) throws FirebaseAuthException {
        try {
            auth.getUser(uid);
        } catch (FirebaseAuthException error) {
            if (error.getAuthErrorCode() != AuthErrorCode.USER_NOT_FOUND) throw error;
            auth.createUser(new UserRecord.CreateRequest().setUid(uid).setEmail(email).setPassword(password).setEmailVerified(true));
        }
    }
}
