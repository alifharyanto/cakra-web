"use client";

/* Ukuran logo dikunci di kode untuk Header & Footer agar tata letak selalu rapi */
export function BrandMark({
  logoUrl,
  businessName = "CakraWeb",
  variant = "header",
}: {
  logoUrl?: string | null;
  businessName?: string;
  variant?: "header" | "footer" | "compact" | "invoice";
}) {
  const src = logoUrl || "/assets/icon/CakraIcon.png";

  const sizeClass =
    variant === "header"
      ? "h-10 w-auto max-w-[180px] sm:h-11"
      : variant === "footer"
      ? "h-9 w-auto max-w-[170px]"
      : variant === "invoice"
      ? "h-10 w-auto max-w-[180px]"
      : "h-7 w-auto max-w-[120px]";

  return (
    <img
      src={src}
      alt={businessName}
      className={`${sizeClass} shrink-0 object-contain`}
    />
  );
}
