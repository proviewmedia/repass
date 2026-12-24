import PrivacyContent from "@/components/legal/PrivacyContent";
import { SiteFooter, SiteNav } from "@/components/marketing/SiteChrome";
import "../site.css";

export const metadata = {
  title: "Privacy Notice",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="mk">
      <SiteNav />
      <main id="main" className="mk-legal">
        <PrivacyContent />
      </main>
      <SiteFooter />
    </div>
  );
}
