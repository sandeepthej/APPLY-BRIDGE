import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";

export default function ServicesPage() {
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">Managed Services</h1>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {[
            { t: "Dedicated Executive Job Search", d: "Manual and permitted-channel discovery tailored to your exact role, experience, and location preferences." },
            { t: "Duplicate & Exclusion Protection", d: "We block duplicate applications and strictly honor your excluded-companies list." },
            { t: "Truthful Resume Tailoring", d: "On Professional and Premium plans, skills and experience are emphasized truthfully—never fabricated." },
            { t: "Verified Evidence & Interview Tracker", d: "Every counted submission has proof verified by an admin, plus centralized interview tracking." },
          ].map((item) => (
            <div key={item.t} className="rounded-[12px] border border-[#E5E9F0] p-6">
              <h2 className="text-base font-semibold text-[#111827]">{item.t}</h2>
              <p className="mt-2 text-sm text-[#6B7280]">{item.d}</p>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
