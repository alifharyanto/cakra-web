import { PortalShell } from "@/src/components/portal/PortalShell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShell mode="admin">{children}</PortalShell>;
}
