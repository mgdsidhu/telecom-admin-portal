package com.example.telecom;

import com.example.telecom.web.GlobalExceptionHandler;
import com.example.telecom.web.RequestIdFilter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertNotNull;

@SpringBootTest
class TelecomDemoApplicationTests {

    @Autowired
    private ApplicationContext context;

    @Test
    void contextLoadsWithErrorHandlingAndRequestIds() {
        assertAll(() -> assertNotNull(context.getBean(GlobalExceptionHandler.class), "global exception handler bean"),
                () -> assertNotNull(context.getBean(RequestIdFilter.class), "request ID filter bean"));
    }

}
