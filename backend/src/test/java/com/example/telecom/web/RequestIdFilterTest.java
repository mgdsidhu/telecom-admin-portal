package com.example.telecom.web;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.hamcrest.Matchers.matchesPattern;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RequestIdFilterTest {

    private static final String UUID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new MdcEchoController()).addFilters(new RequestIdFilter()).build();
    }

    @Test
    void generatesAnIdWhenTheCallerSendsNone() throws Exception {
        mockMvc.perform(get("/mdc")).andExpect(status().isOk())
                .andExpect(header().string(RequestIdFilter.HEADER, matchesPattern(UUID_PATTERN)))
                .andExpect(content().string(matchesPattern(UUID_PATTERN)));
    }

    @Test
    void reusesTheCallersIdAndExposesItInTheMdc() throws Exception {
        mockMvc.perform(get("/mdc").header(RequestIdFilter.HEADER, "abc-123_DEF.4:5")).andExpect(status().isOk())
                .andExpect(header().string(RequestIdFilter.HEADER, "abc-123_DEF.4:5"))
                .andExpect(content().string("abc-123_DEF.4:5"));
    }

    @Test
    void replacesAnUnsafeIncomingId() throws Exception {
        mockMvc.perform(get("/mdc").header(RequestIdFilter.HEADER, "<script>alert(1)</script>"))
                .andExpect(status().isOk())
                .andExpect(header().string(RequestIdFilter.HEADER, matchesPattern(UUID_PATTERN)));
    }

    @Test
    void clearsTheMdcAfterTheRequest() throws Exception {
        mockMvc.perform(get("/mdc").header(RequestIdFilter.HEADER, "abc")).andExpect(status().isOk());

        assertNull(MDC.get(RequestIdFilter.MDC_KEY), "request ID must not leak into the next request on this thread");
    }

    @RestController
    static class MdcEchoController {

        @GetMapping("/mdc")
        String requestId() {
            return MDC.get(RequestIdFilter.MDC_KEY);
        }
    }
}
