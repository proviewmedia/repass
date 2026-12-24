import type { Metadata } from "next";
import { pageMeta } from "@/components/marketing/SeoBlocks";
import PrivacyContent from "@/components/legal/PrivacyContent";

export const metadata: Metadata = pageMeta({
  title: "Privacy Notice — Repass Connect",
  description: "The privacy notice for Repass Connect.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-secondary py-14">
      <div className="wrap" style={{ maxWidth: 760 }}>
        <PrivacyContent />
      </div>
    </main>
  );
}
