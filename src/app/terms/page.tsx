import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/ProsePage";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that apply when you use Clinikkit's calculators, clinical references and everyday tools.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <ProsePage title="Terms of service" meta="Last updated: August 2026">
      <h2>1. Acceptance of terms</h2>
      <p>
        By accessing and using Clinikkit (the &ldquo;Service&rdquo;), you accept and agree to be bound by the terms and
        provisions of this agreement. When using a particular feature of the Service, you are also subject to any
        guidelines or rules posted for that feature.
      </p>

      <h2>2. Educational and reference purpose only</h2>
      <p>
        Clinikkit, including its obstetric tools and all other medical calculators, is provided strictly for
        educational and informational purposes. The Service is not a substitute for professional medical advice,
        diagnosis, or treatment. Always seek the advice of your physician or other qualified health provider with any
        questions you may have regarding a medical condition.
      </p>

      <h2>3. Accuracy of information</h2>
      <p>
        While we strive to ensure the formulas and data presented on this site are accurate, we make no
        representations, warranties, or guarantees, whether express or implied, that the content on our site is
        accurate, complete, or up to date. Clinical data and guidelines are subject to change.
      </p>

      <h2>4. User responsibilities</h2>
      <p>
        You agree to use the Service only for lawful purposes. You agree not to take any action that might compromise
        the security of the site, render the site inaccessible to others, or otherwise cause damage to the site or its
        content.
      </p>

      <h2>5. Modifications to the Service</h2>
      <p>
        We reserve the right to modify or discontinue, temporarily or permanently, the Service (or any part of it) with
        or without notice at any time. Clinikkit shall not be liable to you or to any third party for any modification,
        suspension, or discontinuance of the Service.
      </p>
    </ProsePage>
  );
}
