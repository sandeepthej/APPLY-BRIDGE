import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[900px] px-4 py-16 sm:px-6 space-y-4">
        <div className="inline-block rounded-full border border-[#FED7AA] bg-[#FFEDD5] px-3 py-1 text-xs font-semibold text-[#C2410C]">
          Draft: requires legal review before launch
        </div>
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">Privacy Policy (DPDP Aligned)</h1>
        <p className="text-sm leading-relaxed text-[#6B7280]">
          In accordance with India&apos;s Digital Personal Data Protection (DPDP) Act, we collect only the personal and career data needed to deliver job application assistance. Resumes and proofs are stored privately and accessed only via expiring signed URLs. You may export or request deletion of your data anytime from your account settings.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}
