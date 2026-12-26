import { PortalShell } from "@/src/components/portal/PortalShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShell mode="client">{children}</PortalShell>;
}
