"use client";

import { useState } from "react";
import DataAgreementContent from "@/components/legal/DataAgreementContent";
import PrivacyContent from "@/components/legal/PrivacyContent";
import TermsContent from "@/components/legal/TermsContent";

const DOCUMENTS = [
  { id: "terms", name: "Terms of Service", Content: TermsContent },
  { id: "privacy", name: "Privacy Notice", Content: PrivacyContent },
  { id: "data", name: "Data Agreement", Content: DataAgreementContent },
] as const;

export default function LegalToggle() {
  const [view, setView] = useState<(typeof DOCUMENTS)[number]["id"]>("terms");
  const { Content } = DOCUMENTS.find((d) => d.id === view)!;

  return (
    <div className="flex flex-col gap-4">
      <div className="card-preview-toggle w-fit max-w-full">
        {DOCUMENTS.map((d) => (
          <button
            key={d.id}
            type="button"
            className={view === d.id ? "active" : ""}
            aria-pressed={view === d.id}
            onClick={() => setView(d.id)}
          >
            {d.name}
          </button>
        ))}
      </div>

      <Content />
    </div>
  );
}
