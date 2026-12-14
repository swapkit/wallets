export const limitOrderKeys = {
  all: (cfg: string) => ["limitOrders", cfg] as const,
  detail: (cfg: string, orderId: string) => ["limitOrders", cfg, "detail", orderId] as const,
  list: (cfg: string, addressesKey: string) => ["limitOrders", cfg, "list", addressesKey] as const,
  lists: (cfg: string) => ["limitOrders", cfg, "list"] as const,
};
