import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">About APPLY BRIDGE</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#6B7280]">
          APPLY BRIDGE is a managed job application service built in India for working professionals and serious job seekers. We replace repetitive form-filling with a dedicated human executive, genuine proof for every submission, and clear recruiter response tracking.
        </p>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#6B7280]">
          We build the bridge between where you work today and where you want to work tomorrow.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}
