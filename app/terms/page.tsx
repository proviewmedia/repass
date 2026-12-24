import TermsContent from "@/components/legal/TermsContent";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";
import "../site.css";

export const metadata = {
  title: "Terms of Service",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="mk">
      <SiteNav />
      <main id="main" className="mk-legal">
        <TermsContent />
      </main>
      <SiteFooter />
    </div>
  );
}
