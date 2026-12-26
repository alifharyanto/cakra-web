export type TagihanPaymentMethodId =
  | "qris"
  | "gopay"
  | "bca_va"
  | "bni_va"
  | "bri_va"
  | "mandiri_va"
  | "permata_va"
  | "alfamart"
  | "indomaret";

export type TagihanPaymentGroup = "ewallet" | "va" | "store";

export interface TagihanPaymentMethodMeta {
  id: TagihanPaymentMethodId;
  group: TagihanPaymentGroup;
  label: string;
  description: string;
  logo: string;
  feeLabel: string;
  feeType: "percent" | "flat";
  /** Persen sudah termasuk PPN (contoh: 0.007 = 0,7%). */
  percentRate?: number;
  /** Fee dasar sebelum PPN (Rupiah). */
  flatBaseFee?: number;
  /** PPN 11% untuk channel yang belum termasuk PPN (VA & minimarket). */
  vatRate?: number;
  orderPaymentLabel: string;
}

export const TAGIHAN_PAYMENT_METHODS: TagihanPaymentMethodMeta[] = [
  {
    id: "qris",
    group: "ewallet",
    label: "QRIS",
    description: "GoPay, OVO, DANA, ShopeePay, dan semua m-banking",
    logo: "/images/payments/qris.svg",
    feeLabel: "0,7% (termasuk PPN)",
    feeType: "percent",
    percentRate: 0.007,
    orderPaymentLabel: "QRIS",
  },
  {
    id: "gopay",
    group: "ewallet",
    label: "GoPay",
    description: "Buka langsung di aplikasi GoPay atau scan QR",
    logo: "/images/payments/gopay.svg",
    feeLabel: "2% (termasuk PPN)",
    feeType: "percent",
    percentRate: 0.02,
    orderPaymentLabel: "GoPay",
  },
  {
    id: "bca_va",
    group: "va",
    label: "BCA Virtual Account",
    description: "m-BCA, myBCA, KlikBCA, atau ATM BCA",
    logo: "/images/payments/bca.svg",
    feeLabel: "Rp 4.440 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 4000,
    vatRate: 0.11,
    orderPaymentLabel: "BCA Virtual Account",
  },
  {
    id: "bni_va",
    group: "va",
    label: "BNI Virtual Account",
    description: "wondr by BNI, BNI Mobile, atau ATM BNI",
    logo: "/images/payments/bni.svg",
    feeLabel: "Rp 4.440 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 4000,
    vatRate: 0.11,
    orderPaymentLabel: "BNI Virtual Account",
  },
  {
    id: "bri_va",
    group: "va",
    label: "BRI Virtual Account",
    description: "BRImo, Internet Banking, atau ATM BRI",
    logo: "/images/payments/bri.svg",
    feeLabel: "Rp 4.440 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 4000,
    vatRate: 0.11,
    orderPaymentLabel: "BRI Virtual Account",
  },
  {
    id: "mandiri_va",
    group: "va",
    label: "Mandiri Bill Payment",
    description: "Livin' by Mandiri atau ATM Mandiri",
    logo: "/images/payments/mandiri.svg",
    feeLabel: "Rp 4.440 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 4000,
    vatRate: 0.11,
    orderPaymentLabel: "Mandiri Bill",
  },
  {
    id: "permata_va",
    group: "va",
    label: "Permata Virtual Account",
    description: "PermataMobile X atau transfer ATM Bersama",
    logo: "/images/payments/permata.svg",
    feeLabel: "Rp 4.440 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 4000,
    vatRate: 0.11,
    orderPaymentLabel: "Permata Virtual Account",
  },
  {
    id: "alfamart",
    group: "store",
    label: "Alfamart",
    description: "Alfamart, Alfamidi, atau DAN+DAN",
    logo: "/images/payments/alfamart.svg",
    feeLabel: "Rp 5.550 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 5000,
    vatRate: 0.11,
    orderPaymentLabel: "Alfamart",
  },
  {
    id: "indomaret",
    group: "store",
    label: "Indomaret",
    description: "Bayar di kasir Indomaret terdekat",
    logo: "/images/payments/indomaret.svg",
    feeLabel: "Rp 5.550 (termasuk PPN)",
    feeType: "flat",
    flatBaseFee: 5000,
    vatRate: 0.11,
    orderPaymentLabel: "Indomaret",
  },
];

export const TAGIHAN_PAYMENT_GROUPS: Array<{
  id: TagihanPaymentGroup;
  title: string;
}> = [
  { id: "ewallet", title: "QRIS dan E-Wallet" },
  { id: "va", title: "Virtual Account / m-Banking" },
  { id: "store", title: "Gerai Minimarket" },
];

export function getTagihanPaymentMethod(
  id: string | null | undefined
): TagihanPaymentMethodMeta | null {
  if (!id) return null;
  return TAGIHAN_PAYMENT_METHODS.find((m) => m.id === id) ?? null;
}

export function calculateTagihanFee(
  baseAmount: number,
  methodId: TagihanPaymentMethodId
): { baseAmount: number; baseFee: number; vat: number; fee: number; totalAmount: number } {
  const safeBase = Math.max(0, Math.round(baseAmount));
  const method = getTagihanPaymentMethod(methodId);
  if (!method) {
    return { baseAmount: safeBase, baseFee: 0, vat: 0, fee: 0, totalAmount: safeBase };
  }

  if (method.feeType === "percent") {
    const rate = method.percentRate ?? 0;
    const fee = Math.ceil(safeBase * rate);
    return {
      baseAmount: safeBase,
      baseFee: fee,
      vat: 0,
      fee,
      totalAmount: safeBase + fee,
    };
  }

  const baseFee = method.flatBaseFee ?? 0;
  const vat = Math.round(baseFee * (method.vatRate ?? 0));
  const fee = baseFee + vat;
  return {
    baseAmount: safeBase,
    baseFee,
    vat,
    fee,
    totalAmount: safeBase + fee,
  };
}

export interface TagihanPaymentData {
  method: TagihanPaymentMethodId;
  fee: number;
  baseFee?: number;
  vat?: number;
  totalAmount: number;
  qrisUrl?: string | null;
  qrString?: string | null;
  deeplinkUrl?: string | null;
  vaNumber?: string | null;
  bank?: string | null;
  billerCode?: string | null;
  billKey?: string | null;
  paymentCode?: string | null;
  store?: string | null;
  expiryTime?: string | null;
}

export function parseTagihanPaymentData(
  raw: string | null | undefined,
  fallbackQrisUrl?: string | null,
  fallbackAmount?: number
): TagihanPaymentData | null {
  if (raw) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed) as Partial<TagihanPaymentData>;
        if (parsed.method && getTagihanPaymentMethod(parsed.method)) {
          return {
            method: parsed.method,
            fee: Number(parsed.fee ?? 0),
            baseFee: parsed.baseFee,
            vat: parsed.vat,
            totalAmount: Number(parsed.totalAmount ?? fallbackAmount ?? 0),
            qrisUrl: parsed.qrisUrl ?? fallbackQrisUrl ?? null,
            qrString: parsed.qrString ?? null,
            deeplinkUrl: parsed.deeplinkUrl ?? null,
            vaNumber: parsed.vaNumber ?? null,
            bank: parsed.bank ?? null,
            billerCode: parsed.billerCode ?? null,
            billKey: parsed.billKey ?? null,
            paymentCode: parsed.paymentCode ?? null,
            store: parsed.store ?? null,
            expiryTime: parsed.expiryTime ?? null,
          };
        }
      } catch {
        // Fallback ke format QR string lama di bawah
      }
    } else if (fallbackQrisUrl) {
      return {
        method: "qris",
        fee: 0,
        totalAmount: fallbackAmount ?? 0,
        qrisUrl: fallbackQrisUrl,
        qrString: trimmed,
      };
    }
  }

  if (fallbackQrisUrl) {
    return {
      method: "qris",
      fee: 0,
      totalAmount: fallbackAmount ?? 0,
      qrisUrl: fallbackQrisUrl,
    };
  }

  return null;
}
