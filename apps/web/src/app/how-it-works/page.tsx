import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";

export default function HowItWorksPage() {
  const steps = [
    { n: "1", t: "Register & Authorize", d: "Verify your email, review Terms & Privacy, and sign written authorization for APPLY BRIDGE to apply on your behalf." },
    { n: "2", t: "Complete Career Profile", d: "Share your resume, skills, salary expectations, preferred roles, and excluded companies (such as your current employer)." },
    { n: "3", t: "Executive Assignment", d: "Our admin assigns a dedicated executive to your profile. You always see who is handling your applications." },
    { n: "4", t: "Curated Discovery & Approval", d: "Your executive finds suitable vacancies, runs duplicate & exclusion checks, and requests your approval on sensitive declarations." },
    { n: "5", t: "Authorized Submission & Proof", d: "Applications are submitted through permitted channels and backed by genuine confirmation evidence before counting." },
    { n: "6", t: "Responses & Interviews", d: "Recruiter responses and interview schedules are tracked in your dashboard." },
  ];
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">How APPLY BRIDGE Works</h1>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="rounded-[12px] border border-[#E5E9F0] bg-[#F6F8FB] p-6">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0B1F3A] text-xs font-semibold text-white">{s.n}</span>
              <h2 className="mt-3 text-base font-semibold text-[#111827]">{s.t}</h2>
              <p className="mt-2 text-sm text-[#6B7280]">{s.d}</p>
            </div>
          ))}
        </div>
        <div className="mt-10">
          <Link href="/register" className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
            Get Started
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
