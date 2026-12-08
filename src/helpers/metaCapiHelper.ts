import crypto from "crypto";
import config from "../config";

const sha256 = (value: string): string =>
  crypto.createHash("sha256").update(value.trim().toLowerCase()).digest("hex");

const normalizeBdPhone = (rawPhone: string): string => {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return `88${digits}`;
  return digits;
};

export interface MetaPurchaseEventInput {
  orderNumber: string;
  total: number;
  customerName: string;
  phoneNumber: string;
  items: Array<{
    productId?: string | null;
    sku?: string | null;
    title: string;
    price: number;
    quantity: number;
  }>;
  clientIp?: string;
  userAgent?: string;
  sourceUrl?: string;
}

export async function sendMetaPurchaseEvent(input: MetaPurchaseEventInput): Promise<void> {
  const pixelId = config.meta.pixel_id;
  const accessToken = config.meta.capi_access_token;
  const testEventCode = config.meta.test_event_code;

  if (!pixelId || !accessToken) {
    return;
  }

  try {
    const normalizedPhone = normalizeBdPhone(input.phoneNumber || "");
    const nameParts = (input.customerName || "").trim().split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

    const userData: Record<string, any> = {
      country: [sha256("bd")],
    };

    if (normalizedPhone) userData.ph = [sha256(normalizedPhone)];
    if (firstName) userData.fn = [sha256(firstName)];
    if (lastName) userData.ln = [sha256(lastName)];
    if (input.clientIp) userData.client_ip_address = input.clientIp;
    if (input.userAgent) userData.client_user_agent = input.userAgent;

    const contentIds = input.items.map(
      (item) => item.productId || item.sku || item.title
    );
    const numItems = input.items.reduce((sum, item) => sum + (item.quantity || 1), 0);

    const payload: Record<string, any> = {
      data: [
        {
          event_name: "Purchase",
          event_time: Math.floor(Date.now() / 1000),
          event_id: input.orderNumber,
          action_source: "website",
          event_source_url: input.sourceUrl || `${config.frontend_url}/checkout`,
          user_data: userData,
          custom_data: {
            currency: "BDT",
            value: input.total,
            order_id: input.orderNumber,
            content_type: "product",
            content_ids: contentIds,
            num_items: numItems,
            contents: input.items.map((item) => ({
              id: item.productId || item.sku || item.title,
              quantity: item.quantity || 1,
              item_price: item.price,
            })),
          },
        },
      ],
      ...(testEventCode ? { test_event_code: testEventCode } : {}),
    };

    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("[Meta CAPI] Purchase event failed:", response.status, errorText);
    }
  } catch (err) {
    console.error("[Meta CAPI] Unexpected error sending Purchase event:", err);
  }
}
