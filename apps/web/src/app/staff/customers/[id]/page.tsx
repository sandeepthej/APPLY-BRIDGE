"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface StaffCustomerDetail {
  customer: {
    customer_code: string;
    full_name: string;
    location: string | null;
    current_company: string | null;
    current_title: string | null;
    total_experience_years: number | null;
    expected_salary_inr: number | null;
    notice_period_days: number | null;
    skills: string[];
    status: string;
  };
  preferences: {
    preferred_titles: string[];
    preferred_locations: string[];
    excluded_companies: string[];
    instructions: string | null;
    approval_mode: string;
  } | null;
  resume: { file_name: string; version: number } | null;
}

export default function StaffCustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["staff-customer-detail", id],
    queryFn: () => apiFetch<StaffCustomerDetail>(`/api/v1/staff/customers/${id}`),
  });

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">
              {data ? `${data.customer.full_name} (${data.customer.customer_code})` : "Customer Profile"}
            </h1>
            <p className="text-xs text-[#6B7280]">Declared salary, experience, and profile facts are read-only for staff.</p>
          </div>
          {data && <StatusBadge label={data.customer.status} variant={data.customer.status === "Active" ? "verified" : "pending"} />}
        </div>

        {isLoading || !data ? (
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 text-sm text-[#6B7280]">Loading customer profile...</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-3 text-sm">
              <h2 className="font-semibold text-[#0B1F3A]">Career Summary</h2>
              <p><span className="text-[#6B7280]">Current Role:</span> {data.customer.current_title || "—"} at {data.customer.current_company || "—"}</p>
              <p><span className="text-[#6B7280]">Experience:</span> {data.customer.total_experience_years ?? "—"} years</p>
              <p><span className="text-[#6B7280]">Location:</span> {data.customer.location || "—"}</p>
              <p><span className="text-[#6B7280]">Notice Period:</span> {data.customer.notice_period_days ?? "—"} days</p>
              <p><span className="text-[#6B7280]">Resume:</span> {data.resume ? `${data.resume.file_name} (v${data.resume.version})` : "Not uploaded"}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {data.customer.skills.map((s) => (
                  <span key={s} className="rounded-full border border-[#E5E9F0] bg-[#F6F8FB] px-2.5 py-0.5 text-xs">{s}</span>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-3 text-sm">
              <h2 className="font-semibold text-[#0B1F3A]">Preferences & Exclusions</h2>
              <p><span className="text-[#6B7280]">Preferred Roles:</span> {data.preferences?.preferred_titles.join(", ") || "—"}</p>
              <p><span className="text-[#6B7280]">Preferred Locations:</span> {data.preferences?.preferred_locations.join(", ") || "—"}</p>
              <p><span className="text-[#6B7280]">Excluded Companies:</span> {data.preferences?.excluded_companies.join(", ") || "None"}</p>
              <p><span className="text-[#6B7280]">Approval Mode:</span> {data.preferences?.approval_mode || "sensitive_only"}</p>
              <p><span className="text-[#6B7280]">Instructions:</span> {data.preferences?.instructions || "None"}</p>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
