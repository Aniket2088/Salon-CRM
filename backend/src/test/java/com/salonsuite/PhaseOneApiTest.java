package com.salonsuite;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:salonsuite-test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.demo.seed=true"
})
@AutoConfigureMockMvc
class PhaseOneApiTest {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ISO_LOCAL_DATE;

    @Autowired
    private MockMvc mockMvc;

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        return JsonPath.read(body, "$.accessToken");
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private LocalDate nextWorkingDay(String token, long employeeId) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/schedule?branchId=1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andReturn();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);

        List<String> branchOff = JsonPath.read(body, "$.weeklyOffDays");
        List<java.util.Map<String, Object>> employees = JsonPath.read(body, "$.employees");
        List<String> employeeOff = employees.stream()
                .filter(entry -> Long.valueOf(String.valueOf(entry.get("id"))).equals(employeeId))
                .findFirst()
                .map(entry -> (List<String>) entry.get("weeklyOffDays"))
                .orElse(List.of());

        LocalDate date = LocalDate.now().plusDays(1);
        while (branchOff.contains(date.getDayOfWeek().name())
                || employeeOff.contains(date.getDayOfWeek().name())) {
            date = date.plusDays(1);
        }
        return date;
    }

    @Test
    void loginWorksAndProtectedEndpointsRejectAnonymous() throws Exception {
        mockMvc.perform(get("/api/branches")).andExpect(status().isUnauthorized());

        String token = login("admin@salonsuite.app", "Admin@123");
        mockMvc.perform(get("/api/branches").header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].code").value("KPG"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"admin@salonsuite.app","password":"wrong-password"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void branchManagerIsScopedToOwnBranch() throws Exception {
        String token = login("manager@salonsuite.app", "Manager@123");

        mockMvc.perform(get("/api/branches").header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].code").value("KPG"));

        mockMvc.perform(get("/api/appointments?branchId=2")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/appointments?branchId=1&from=" + LocalDate.now() + "&to=" + LocalDate.now())
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk());
    }

    @Test
    void bookingIsCreatedAndOverlapIsRejected() throws Exception {
        String token = login("admin@salonsuite.app", "Admin@123");
        String date = nextWorkingDay(token, 1).format(DATE);

        String payload = """
                {
                  "branchId": 1,
                  "employeeId": 1,
                  "customerId": 1,
                  "startAt": "%sT11:00:00",
                  "serviceIds": [1],
                  "source": "PHONE",
                  "discount": 50
                }
                """.formatted(date);

        mockMvc.perform(post("/api/appointments")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").exists())
                .andExpect(jsonPath("$.status").value("BOOKED"))
                .andExpect(jsonPath("$.payable").value(750));

        mockMvc.perform(post("/api/appointments")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    void bookingOnBranchWeeklyOffIsRejected() throws Exception {
        String token = login("admin@salonsuite.app", "Admin@123");

        MvcResult schedule = mockMvc.perform(get("/api/schedule?branchId=1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andReturn();
        List<String> branchOff = JsonPath.read(
                schedule.getResponse().getContentAsString(StandardCharsets.UTF_8),
                "$.weeklyOffDays");

        LocalDate closedDay = LocalDate.now().plusDays(1);
        while (!branchOff.contains(closedDay.getDayOfWeek().name())) {
            closedDay = closedDay.plusDays(1);
        }

        String payload = """
                {
                  "branchId": 1,
                  "employeeId": 2,
                  "customerId": 1,
                  "startAt": "%sT10:00:00",
                  "serviceIds": [7]
                }
                """.formatted(closedDay.format(DATE));

        mockMvc.perform(post("/api/appointments")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("closed")));
    }

    @Test
    void validationRejectsMissingServices() throws Exception {
        String token = login("admin@salonsuite.app", "Admin@123");
        String payload = """
                {"branchId": 1, "employeeId": 1, "startAt": "%sT12:00:00", "serviceIds": []}
                """.formatted(nextWorkingDay(token, 1).format(DATE));

        mockMvc.perform(post("/api/appointments")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors.serviceIds").exists());
    }

    @Test
    void refreshTokenRotatesAndRestoresSession() throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"reception@salonsuite.app","password":"Reception@123"}
                                """))
                .andExpect(status().isOk())
                .andReturn();

        String setCookie = loginResult.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookie).isNotNull();
        String refreshValue = setCookie.split(";", 2)[0].split("=", 2)[1];

        MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
                        .cookie(new Cookie("ss_refresh", refreshValue)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").exists())
                .andReturn();

        String rotated = refreshResult.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertThat(rotated).isNotNull();
        assertThat(rotated).isNotEqualTo(setCookie);

        mockMvc.perform(post("/api/auth/refresh").cookie(new Cookie("ss_refresh", refreshValue)))
                .andExpect(status().isUnauthorized());
    }
}
