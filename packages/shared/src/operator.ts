import { z } from "zod";
import { orderSchema } from "./session.js";
export const operatorIdleMs = 30_000;
export const operatorOrder = orderSchema
  .pick({ id: true, order_no: true, status: true, total_aed: true, items: true, created_at: true })
  .extend({
    local_order_no: z.string().nullable(),
    makers: z.object({ display_name_en: z.string() }),
  });
export const operatorOrders = z.array(operatorOrder);
export type OperatorOrder = z.infer<typeof operatorOrder>;
export const orderDecision = z.strictObject({
  id: z.uuid(),
  status: z.enum(["fulfilled", "cancelled"]),
});
export const operatorAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("unlock"), pin: z.string().max(32) }),
  z.strictObject({ action: z.enum(["close", "refresh", "touch"]) }),
  orderDecision.extend({ action: z.literal("decide") }),
]);
