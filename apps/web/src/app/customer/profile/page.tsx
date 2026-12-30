"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { apiFetch } from "@/lib/api";

interface OnboardingState {
  customer_code: string;
  status: string;
  personal: { full_name: string; phone: string | null; location: string | null };
  professional: { current_company: string | null; current_title: string | null; total_experience_years: number | null; expected_salary_inr: number | null; notice_period_days: number | null; skills: string[] };
  preferences: { preferred_titles: string[]; preferred_locations: string[]; excluded_companies: string[]; approval_mode: string; instructions: string | null } | null;
  resume: { file_name: string; version_number: number } | null;
}

export default function CustomerProfilePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["onboarding-state"],
    queryFn: () => apiFetch<OnboardingState>("/api/v1/onboarding/state"),
  });

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-[#0B1F3A]">Profile, Preferences & Resume</h1>
          <Link href="/onboarding" className="rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white">
            Update Details
          </Link>
        </div>

        {isLoading || !data ? (
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 text-sm text-[#6B7280]">Loading your profile...</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-2.5 text-sm">
              <h2 className="font-semibold text-[#0B1F3A]">Personal & Career</h2>
              <p><span className="text-[#6B7280]">Name:</span> {data.personal.full_name || "—"} ({data.customer_code})</p>
              <p><span className="text-[#6B7280]">Phone:</span> {data.personal.phone || "—"}</p>
              <p><span className="text-[#6B7280]">Location:</span> {data.personal.location || "—"}</p>
              <p><span className="text-[#6B7280]">Current Role:</span> {data.professional.current_title || "—"} at {data.professional.current_company || "—"}</p>
              <p><span className="text-[#6B7280]">Experience:</span> {data.professional.total_experience_years ?? "—"} years</p>
              <p><span className="text-[#6B7280]">Expected Salary:</span> {data.professional.expected_salary_inr ? `₹${data.professional.expected_salary_inr.toLocaleString("en-IN")}` : "—"}</p>
              <p><span className="text-[#6B7280]">Resume:</span> {data.resume ? `${data.resume.file_name} (v${data.resume.version_number})` : "Not uploaded yet"}</p>
            </div>

            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-2.5 text-sm">
              <h2 className="font-semibold text-[#0B1F3A]">Preferences & Exclusions</h2>
              <p><span className="text-[#6B7280]">Target Roles:</span> {data.preferences?.preferred_titles.join(", ") || "—"}</p>
              <p><span className="text-[#6B7280]">Target Locations:</span> {data.preferences?.preferred_locations.join(", ") || "—"}</p>
              <p><span className="text-[#6B7280]">Excluded Companies:</span> {data.preferences?.excluded_companies.join(", ") || "None"}</p>
              <p><span className="text-[#6B7280]">Approval Setting:</span> {data.preferences?.approval_mode === "all" ? "Approve every application" : "Sensitive declarations only"}</p>
              <p><span className="text-[#6B7280]">Instructions:</span> {data.preferences?.instructions || "None"}</p>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
