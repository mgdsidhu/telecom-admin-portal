package com.example.telecom.controller;

import com.example.telecom.web.GlobalExceptionHandler;
import com.example.telecom.web.RequestIdFilter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

/**
 * Builds a standalone MockMvc wired like the running app: the global error
 * handler and the request-ID filter are registered, and Bean Validation is
 * picked up automatically from the classpath.
 */
final class ApiMockMvc {

    private ApiMockMvc() {
    }

    static MockMvc standalone(Object... controllers) {
        return MockMvcBuilders.standaloneSetup(controllers).setControllerAdvice(new GlobalExceptionHandler())
                .addFilters(new RequestIdFilter()).build();
    }
}
