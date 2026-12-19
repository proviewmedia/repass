import { getCurrentBusiness } from "@/lib/current-business";
import DashboardSidebar from "./DashboardSidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { business } = await getCurrentBusiness();

  return (
    <div className="app-ui flex min-h-screen flex-col bg-background sm:h-screen sm:flex-row sm:gap-3 sm:overflow-hidden sm:bg-[#0b1a33] sm:p-3">
      <DashboardSidebar businessName={business.name} />
      <main className="min-w-0 flex-1 overflow-hidden sm:rounded-3xl sm:bg-background sm:shadow-xl sm:shadow-black/30">
        <div className="h-full sm:overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
