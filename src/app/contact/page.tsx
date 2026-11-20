import type { Metadata } from "next";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Suggest a tool",
  description: "Ask for a calculator, score or utility you need, or report a result that looks wrong. Suggestions shape what Clinikkit builds next.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="page-frame grid gap-12 py-16 sm:py-24 lg:grid-cols-12">
      <header className="lg:col-span-5">
        <h1 className="display-xl">Suggest a tool</h1>
        <p className="mt-6 max-w-[40ch] text-lg text-muted-foreground">
          Tell us the score, calculation or utility you keep searching for, or report a result that looks wrong.
        </p>
      </header>
      <div className="lg:col-span-6 lg:col-start-7">
        <ContactForm />
      </div>
    </div>
  );
}
