export type OrderStatusValue =
  | "pending"
  | "processing"
  | "out_for_delivery"
  | "completed"
  | "cancelled";

export const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatusValue; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "completed", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export function normalizeOrderStatus(raw?: string | null): OrderStatusValue {
  const cleaned = String(raw || "").trim().toLowerCase();
  if (cleaned === "delivered" || cleaned === "completed") return "completed";
  if (cleaned === "out_for_delivery" || cleaned === "out for delivery") return "out_for_delivery";
  if (cleaned === "processing") return "processing";
  if (cleaned === "cancelled" || cleaned === "canceled") return "cancelled";
  return "pending";
}

export function getOrderStatusMeta(raw?: string | null): {
  value: OrderStatusValue;
  label: string;
  pillClass: string;
  selectClass: string;
  stepIndex: number;
} {
  const value = normalizeOrderStatus(raw);
  switch (value) {
    case "processing":
      return {
        value,
        label: "Processing",
        pillClass: "text-blue-700 bg-blue-50 border border-blue-200",
        selectClass: "text-blue-800 bg-blue-50 border-blue-200 focus:border-blue-500",
        stepIndex: 1,
      };
    case "out_for_delivery":
      return {
        value,
        label: "Out for Delivery",
        pillClass: "text-indigo-700 bg-indigo-50 border border-indigo-200",
        selectClass: "text-indigo-800 bg-indigo-50 border-indigo-200 focus:border-indigo-500",
        stepIndex: 2,
      };
    case "completed":
      return {
        value,
        label: "Delivered",
        pillClass: "text-green-700 bg-green-50 border border-green-200",
        selectClass: "text-green-800 bg-green-50 border-green-200 focus:border-green-600",
        stepIndex: 3,
      };
    case "cancelled":
      return {
        value,
        label: "Cancelled",
        pillClass: "text-rose-700 bg-rose-50 border border-rose-200",
        selectClass: "text-rose-800 bg-rose-50 border-rose-200 focus:border-rose-500",
        stepIndex: -1,
      };
    case "pending":
    default:
      return {
        value: "pending",
        label: "Pending",
        pillClass: "text-amber-700 bg-amber-50 border border-amber-200",
        selectClass: "text-amber-800 bg-amber-50 border-amber-200 focus:border-amber-500",
        stepIndex: 0,
      };
  }
}
