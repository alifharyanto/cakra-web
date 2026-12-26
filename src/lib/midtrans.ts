import crypto from "crypto";

export interface MidtransQrisChargeInput {
  orderId: string;
  grossAmount: number;
  itemId: string;
  itemName: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  expiryMinutes?: number;
}

export interface MidtransQrisChargeResult {
  transactionId: string;
  orderId: string;
  grossAmount: string;
  transactionStatus: string;
  qrisUrl: string | null;
  qrString: string | null;
  expiryTime: string | null;
}

function getBaseApiUrl(): string {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() ?? "";
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION !== "false";

  if (isProduction && serverKey.startsWith("SB-")) {
    throw new Error(
      "Mismatch kunci Midtrans: MIDTRANS_IS_PRODUCTION=\"true\" tetapi MIDTRANS_SERVER_KEY masih kunci Sandbox (diawali SB-). Ganti dengan Server Key Production (Mid-server-...) atau ubah MIDTRANS_IS_PRODUCTION=\"false\" untuk testing Sandbox."
    );
  }
  if (!isProduction && serverKey && !serverKey.startsWith("SB-")) {
    throw new Error(
      "Mismatch kunci Midtrans: MIDTRANS_IS_PRODUCTION=\"false\" tetapi MIDTRANS_SERVER_KEY terlihat seperti kunci Production (tanpa SB-). Periksa kembali .env.local."
    );
  }

  return isProduction
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
}

export function isMidtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY?.trim());
}

function getAuthHeader(): string {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() ?? "";
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

export async function createMidtransQrisCharge(
  input: MidtransQrisChargeInput
): Promise<MidtransQrisChargeResult> {
  if (!isMidtransConfigured()) {
    throw new Error(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di .env.local. Isi kunci Midtrans Production terlebih dahulu."
    );
  }

  const baseUrl = getBaseApiUrl();
  const safeName = input.customerName.trim().slice(0, 50) || "Pelanggan CakraWeb";
  const nameParts = safeName.split(/\s+/);
  const firstName = nameParts[0] || "Pelanggan";
  const lastName = nameParts.slice(1).join(" ") || "CakraWeb";

  const payload = {
    payment_type: "qris",
    transaction_details: {
      order_id: input.orderId,
      gross_amount: Math.round(input.grossAmount),
    },
    item_details: [
      {
        id: input.itemId.slice(0, 50),
        price: Math.round(input.grossAmount),
        quantity: 1,
        name: input.itemName.slice(0, 50),
      },
    ],
    customer_details: {
      first_name: firstName,
      last_name: lastName,
      email: input.customerEmail,
      phone: input.customerPhone || undefined,
    },
    qris: {
      acquirer: "gopay",
    },
    custom_expiry: {
      expiry_duration: input.expiryMinutes ?? 30,
      unit: "minute",
    },
  };

  const response = await fetch(`${baseUrl}/v2/charge`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: getAuthHeader(),
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const data = (await response.json()) as {
    status_code?: string;
    status_message?: string;
    error_messages?: string[];
    transaction_id?: string;
    order_id?: string;
    gross_amount?: string;
    transaction_status?: string;
    qr_string?: string;
    expiry_time?: string;
    actions?: Array<{ name: string; method: string; url: string }>;
  };

  if (
    !response.ok ||
    (data.status_code && !["200", "201"].includes(data.status_code))
  ) {
    const detail =
      data.error_messages?.join(", ") || data.status_message || "";
    throw new Error(
      detail ||
        `Gagal membuat tagihan QRIS Midtrans (HTTP ${response.status}).`
    );
  }

  const qrAction = data.actions?.find((a) => a.name === "generate-qr-code");

  return {
    transactionId: data.transaction_id || "",
    orderId: data.order_id || input.orderId,
    grossAmount: data.gross_amount || String(Math.round(input.grossAmount)),
    transactionStatus: data.transaction_status || "pending",
    qrisUrl: qrAction?.url ?? null,
    qrString: data.qr_string ?? null,
    expiryTime: data.expiry_time ?? null,
  };
}

export async function getMidtransTransactionStatus(orderId: string): Promise<{
  transactionId: string;
  transactionStatus: string;
  fraudStatus?: string;
  grossAmount?: string;
}> {
  if (!isMidtransConfigured()) {
    throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi.");
  }

  const baseUrl = getBaseApiUrl();
  const response = await fetch(
    `${baseUrl}/v2/${encodeURIComponent(orderId)}/status`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(),
      },
      cache: "no-store",
    }
  );

  const data = (await response.json()) as {
    transaction_id?: string;
    transaction_status?: string;
    fraud_status?: string;
    gross_amount?: string;
    status_message?: string;
  };

  if (!response.ok || !data.transaction_status) {
    throw new Error(
      data.status_message || "Gagal memeriksa status pembayaran Midtrans."
    );
  }

  return {
    transactionId: data.transaction_id || "",
    transactionStatus: data.transaction_status,
    fraudStatus: data.fraud_status,
    grossAmount: data.gross_amount,
  };
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey || !params.signatureKey) return false;

  const expected = crypto
    .createHash("sha512")
    .update(
      `${params.orderId}${params.statusCode}${params.grossAmount}${serverKey}`
    )
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signatureKey, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isMidtransPaidStatus(
  transactionStatus: string,
  fraudStatus?: string
): boolean {
  if (transactionStatus === "settlement") return true;
  if (transactionStatus === "capture") {
    return !fraudStatus || fraudStatus === "accept";
  }
  return false;
}

export interface MidtransTagihanChargeInput {
  orderId: string;
  method:
    | "qris"
    | "gopay"
    | "bca_va"
    | "bni_va"
    | "bri_va"
    | "mandiri_va"
    | "permata_va"
    | "alfamart"
    | "indomaret";
  baseAmount: number;
  feeAmount: number;
  itemId: string;
  itemName: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  callbackUrl?: string;
  expiryMinutes?: number;
}

export interface MidtransTagihanChargeResult {
  transactionId: string;
  orderId: string;
  grossAmount: string;
  transactionStatus: string;
  qrisUrl: string | null;
  qrString: string | null;
  deeplinkUrl: string | null;
  vaNumber: string | null;
  bank: string | null;
  billerCode: string | null;
  billKey: string | null;
  paymentCode: string | null;
  store: string | null;
  expiryTime: string | null;
}

export async function createMidtransTagihanCharge(
  input: MidtransTagihanChargeInput
): Promise<MidtransTagihanChargeResult> {
  if (!isMidtransConfigured()) {
    throw new Error(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di .env.local. Isi kunci Midtrans terlebih dahulu."
    );
  }

  const baseUrl = getBaseApiUrl();
  const basePrice = Math.round(input.baseAmount);
  const feePrice = Math.max(0, Math.round(input.feeAmount));
  const grossAmount = basePrice + feePrice;

  const safeName = input.customerName.trim().slice(0, 50) || "Pelanggan CakraWeb";
  const nameParts = safeName.split(/\s+/);
  const firstName = nameParts[0] || "Pelanggan";
  const lastName = nameParts.slice(1).join(" ") || "CakraWeb";

  const itemDetails = [
    {
      id: input.itemId.slice(0, 50),
      price: basePrice,
      quantity: 1,
      name: (input.itemName.trim() || "Tagihan CakraWeb").slice(0, 50),
    },
  ];
  if (feePrice > 0) {
    itemDetails.push({
      id: "MIDTRANS-FEE",
      price: feePrice,
      quantity: 1,
      name: "Biaya layanan & PPN",
    });
  }

  const payload: Record<string, unknown> = {
    transaction_details: {
      order_id: input.orderId,
      gross_amount: grossAmount,
    },
    item_details: itemDetails,
    customer_details: {
      first_name: firstName,
      last_name: lastName,
      email: input.customerEmail,
      phone: input.customerPhone || undefined,
    },
    custom_expiry: {
      expiry_duration: input.expiryMinutes ?? 60,
      unit: "minute",
    },
  };

  if (input.method === "qris") {
    payload.payment_type = "qris";
    payload.qris = { acquirer: "gopay" };
  } else if (input.method === "gopay") {
    payload.payment_type = "gopay";
    payload.gopay = input.callbackUrl
      ? { enable_callback: true, callback_url: input.callbackUrl }
      : { enable_callback: false };
  } else if (
    input.method === "bca_va" ||
    input.method === "bni_va" ||
    input.method === "bri_va"
  ) {
    payload.payment_type = "bank_transfer";
    payload.bank_transfer = { bank: input.method.replace("_va", "") };
  } else if (input.method === "permata_va") {
    payload.payment_type = "permata";
  } else if (input.method === "mandiri_va") {
    payload.payment_type = "echannel";
    payload.echannel = {
      bill_info1: "Pembayaran:",
      bill_info2: "Tagihan CakraWeb",
    };
  } else if (input.method === "alfamart" || input.method === "indomaret") {
    payload.payment_type = "cstore";
    payload.cstore = {
      store: input.method,
      message: "Tagihan CakraWeb",
    };
  }

  const response = await fetch(`${baseUrl}/v2/charge`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: getAuthHeader(),
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const data = (await response.json()) as {
    status_code?: string;
    status_message?: string;
    error_messages?: string[];
    transaction_id?: string;
    order_id?: string;
    gross_amount?: string;
    transaction_status?: string;
    qr_string?: string;
    expiry_time?: string;
    permata_va_number?: string;
    va_numbers?: Array<{ bank: string; va_number: string }>;
    biller_code?: string;
    bill_key?: string;
    payment_code?: string;
    store?: string;
    actions?: Array<{ name: string; method: string; url: string }>;
  };

  if (
    !response.ok ||
    (data.status_code && !["200", "201"].includes(data.status_code))
  ) {
    const detail =
      data.error_messages?.join(", ") || data.status_message || "";
    throw new Error(
      detail ||
        `Gagal membuat pembayaran Midtrans (HTTP ${response.status}).`
    );
  }

  const qrAction = data.actions?.find((a) => a.name === "generate-qr-code");
  const deeplinkAction = data.actions?.find((a) => a.name === "deeplink-redirect");
  const firstVa = data.va_numbers?.[0];

  return {
    transactionId: data.transaction_id || "",
    orderId: data.order_id || input.orderId,
    grossAmount: data.gross_amount || String(grossAmount),
    transactionStatus: data.transaction_status || "pending",
    qrisUrl: qrAction?.url ?? null,
    qrString: data.qr_string ?? null,
    deeplinkUrl: deeplinkAction?.url ?? null,
    vaNumber: firstVa?.va_number ?? data.permata_va_number ?? null,
    bank:
      firstVa?.bank ?? (input.method === "permata_va" ? "permata" : null),
    billerCode: data.biller_code ?? null,
    billKey: data.bill_key ?? null,
    paymentCode: data.payment_code ?? null,
    store:
      data.store ??
      (input.method === "alfamart" || input.method === "indomaret"
        ? input.method
        : null),
    expiryTime: data.expiry_time ?? null,
  };
}
