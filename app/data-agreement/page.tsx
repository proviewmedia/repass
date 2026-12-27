import DataAgreementContent from "@/components/legal/DataAgreementContent";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";
import "../site.css";

export const metadata = {
  title: "Data Agreement",
  alternates: { canonical: "/data-agreement" },
};

export default function DataAgreementPage() {
  return (
    <div className="mk">
      <SiteNav />
      <main id="main" className="mk-legal">
        <DataAgreementContent />
      </main>
      <SiteFooter />
    </div>
  );
}
