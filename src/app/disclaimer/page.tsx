import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/ProsePage";

export const metadata: Metadata = {
  title: "Medical disclaimer",
  description: "Clinikkit's calculators are reference tools for education. Read how results should and should not be used in patient care.",
  alternates: { canonical: "/disclaimer" },
};

export default function DisclaimerPage() {
  return (
    <ProsePage title="Medical disclaimer" meta="Last updated: August 2026">
      <h2>1. No medical advice</h2>
      <p>
        The information, calculators and other tools provided on Clinikkit (the &ldquo;Site&rdquo;) are intended for
        educational and informational purposes only. The Site does not provide medical advice, diagnosis, or
        treatment.
      </p>

      <h2>2. Who the tools are for</h2>
      <p>
        While our tools are built to professional standards, they are designed to serve as quick-reference utilities.
        They are not intended to replace the clinical judgement of a healthcare professional. Non-medical users should
        not use this site to self-diagnose or self-treat any medical condition.
      </p>

      <h2>3. Professional verification</h2>
      <p>
        Medical knowledge and practice guidelines change constantly. While we make every effort to ensure the accuracy
        of the formulas and reference ranges provided, errors may occur. It is the responsibility of the treating
        physician or healthcare provider to independently verify all calculations and clinical guidelines before
        applying them to patient care.
      </p>

      <h2>4. Limitation of liability</h2>
      <p>
        In no event shall Clinikkit, its authors, contributors, or affiliated parties be liable for any direct,
        indirect, incidental, consequential, special, or exemplary damages arising out of or in connection with the use
        of the Site, the content, or the calculators, whether based in contract, tort, strict liability, or otherwise.
      </p>
    </ProsePage>
  );
}
