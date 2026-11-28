package com.bookhive.fineservice.controller;

import com.bookhive.fineservice.model.Fine;
import com.bookhive.fineservice.service.FineService;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import jakarta.servlet.ServletException;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class FineControllerTest {
    private final FineService service = mock(FineService.class);
    private final MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new FineController(service)).build();

    @Test
    void payEndpointSuppliesDefaultPaymentWhenBodyMissing() throws Exception {
        Fine fine = Fine.builder().fineId(1L).status(Fine.FineStatus.PAID).build();
        when(service.payFine(eq(1L), any())).thenReturn(fine);

        mockMvc.perform(put("/api/fines/1/pay"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"));
        verify(service).payFine(eq(1L), argThat(request ->
                "Online Payment".equals(request.getPaymentMethod())));
    }

    @Test
    void missingFinePropagatesAsServerErrorWithoutFallback() throws Exception {
        when(service.getFineById(404L)).thenThrow(new RuntimeException("Fine record not found"));
        org.junit.jupiter.api.Assertions.assertThrows(ServletException.class,
                () -> mockMvc.perform(get("/api/fines/404")));
    }
}
