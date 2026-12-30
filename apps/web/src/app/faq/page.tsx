import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";

export default function FaqPage() {
  const items = [
    { q: "Do you guarantee interviews?", a: "No. APPLY BRIDGE never guarantees interviews or job offers. We guarantee diligent, relevant applications with genuine proof." },
    { q: "Can I exclude my current employer?", a: "Yes. During onboarding and in your profile preferences, you can list any companies we must never apply to." },
    { q: "Can staff change my salary or experience?", a: "No. Declared facts are read-only for staff. Sensitive declarations require your explicit approval." },
    { q: "Can I pause my service?", a: "Yes. You can pause or resume applications anytime from your customer dashboard." },
  ];
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[900px] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">Frequently Asked Questions</h1>
        <div className="mt-8 space-y-4">
          {items.map((i) => (
            <div key={i.q} className="rounded-[12px] border border-[#E5E9F0] p-5">
              <h2 className="text-base font-semibold text-[#111827]">{i.q}</h2>
              <p className="mt-1.5 text-sm text-[#6B7280]">{i.a}</p>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
