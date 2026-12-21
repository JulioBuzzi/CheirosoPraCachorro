-- Restrições de integridade que o Prisma não expressa no schema.
ALTER TABLE "Product" ADD CONSTRAINT "product_stock_non_negative" CHECK ("stock" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "product_price_positive" CHECK ("priceCents" > 0);
ALTER TABLE "Product" ADD CONSTRAINT "product_promo_valid" CHECK ("promoPriceCents" IS NULL OR ("promoPriceCents" > 0 AND "promoPriceCents" < "priceCents"));
ALTER TABLE "CartItem" ADD CONSTRAINT "cart_item_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT "order_item_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "Order" ADD CONSTRAINT "order_total_non_negative" CHECK ("totalCents" >= 0);
ALTER TABLE "Coupon" ADD CONSTRAINT "coupon_used_within_limit" CHECK ("maxUses" IS NULL OR "usedCount" <= "maxUses");
ALTER TABLE "Appointment" ADD CONSTRAINT "appointment_range_valid" CHECK ("endsAt" > "startsAt");
ALTER TABLE "Service" ADD CONSTRAINT "service_duration_positive" CHECK ("durationMinutes" > 0);
