import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";

export default function AuthorizationPage() {
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[900px] px-4 py-16 sm:px-6 space-y-4">
        <div className="inline-block rounded-full border border-[#FED7AA] bg-[#FFEDD5] px-3 py-1 text-xs font-semibold text-[#C2410C]">
          Draft: requires legal review before launch
        </div>
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">Application Authorization & Consent</h1>
        <p className="text-sm leading-relaxed text-[#6B7280]">
          By accepting this authorization during onboarding, you grant APPLY BRIDGE and your assigned executive written permission to submit job applications using your approved resume and career profile through permitted channels. Sensitive declarations, salary commitments, and legal attestations always require your explicit approval.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}
