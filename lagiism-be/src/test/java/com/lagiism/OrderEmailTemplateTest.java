package com.lagiism;

import com.lagiism.email.service.EmailService;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class OrderEmailTemplateTest {

    @Autowired
    private EmailService emailService;

    @Test
    void orderConfirmationEmailRendersCleanBrandingSanitizesAdminRolesAndShowsAccurateDetails() {
        assertThat(new ClassPathResource("static/email/lagiism-logo.png").exists()).isTrue();

        Order order = Order.builder()
                .orderCode("LG-20261201-AB12CD")
                .recipientName("LAGIISM Super Admin")
                .recipientPhone("0328668605")
                .recipientEmail("customer@example.com")
                .shippingAddress("86 Tran Hung Dao, La Gi")
                .shippingCity("Binh Thuan")
                .paymentMethod("BANK")
                .paymentStatus("PENDING")
                .status("PENDING")
                .totalVnd(900_000L)
                .publicAccessToken("tok123456")
                .build();

        OrderItem item1 = OrderItem.builder()
                .order(order)
                .productSlug("lg-tee-01")
                .productName("LAGIISM BOXY WASHED TEE")
                .colorName("WASHED CHARCOAL")
                .size("L")
                .quantity(2)
                .unitPriceVnd(450_000L)
                .imageUrl("https://res.cloudinary.com/demo/image/upload/v1/tee.jpg")
                .build();
        order.setItems(List.of(item1));

        String html = emailService.renderOrderConfirmationHtml(
                order,
                "https://lagiism.com/order/LG-20261201-AB12CD?token=tok123456"
        );

        assertThat(html).contains("cid:lagiism-logo");
        assertThat(html).contains("#LG-20261201-AB12CD");
        assertThat(html).contains("Cảm ơn bạn đã đặt hàng tại LAGIISM.");
        assertThat(html).contains("Thank you for shopping with LAGIISM.");
        assertThat(html).contains("Quý khách");
        assertThat(html).contains("Valued Customer");
        assertThat(html).doesNotContain("Super Admin");
        assertThat(html).contains("https://lagiism.com/order/LG-20261201-AB12CD?token=tok123456");
        assertThat(html).contains("https://res.cloudinary.com/demo/image/upload/v1/tee.jpg");
        assertThat(html).contains("LAGIISM BOXY WASHED TEE");
        assertThat(html).contains("WASHED CHARCOAL · Size L");
        assertThat(html).contains("900.000 ₫");
        assertThat(html).contains("Chờ xác nhận thanh toán");
        assertThat(html).contains("Fanpage");
        assertThat(html).doesNotContain("studio@lagiism.com");

        order.setStatus("CANCELLED");
        String cancelledHtml = emailService.renderOrderCancelledHtml(order);
        assertThat(cancelledHtml).contains("cid:lagiism-logo");
        assertThat(cancelledHtml).contains("ORDER CANCELLED");
        assertThat(cancelledHtml).contains("LG-20261201-AB12CD");
        assertThat(cancelledHtml).contains("Quý khách");
        assertThat(cancelledHtml).contains("Fanpage");
        assertThat(cancelledHtml).doesNotContain("studio@lagiism.com");
        assertThat(cancelledHtml).doesNotContain("Super Admin");
    }
}
