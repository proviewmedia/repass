import type { Metadata } from "next";
import { pageMeta } from "@/components/marketing/SeoBlocks";
import TermsContent from "@/components/legal/TermsContent";

export const metadata: Metadata = pageMeta({
  title: "Terms of Service — Repass Connect",
  description: "The terms of service for Repass Connect.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-secondary py-14">
      <div className="wrap" style={{ maxWidth: 760 }}>
        <TermsContent />
      </div>
    </main>
  );
}
