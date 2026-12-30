"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

const TABS = ["Personal", "Professional", "Preferences", "Resumes", "Applications", "Interviews", "Assignments", "Subscriptions", "Activity"] as const;

interface CustomerDetail {
  personal: { id: string; customer_code: string; full_name: string; email: string; phone: string | null; location: string | null; status: string; created_at: string };
  professional: { current_company: string | null; current_title: string | null; total_experience_years: number | null; current_salary_inr: number | null; expected_salary_inr: number | null; notice_period_days: number | null; skills: string[] };
  preferences: { preferred_titles: string[]; preferred_locations: string[]; work_modes: string[]; excluded_companies: string[]; instructions: string | null; approval_mode: string } | null;
  resumes: { id: string; version: number; file_name: string; is_current: boolean; created_at: string }[];
  applications: { id: string; company_name: string; role_title: string; status: string; submitted_at: string | null }[];
  interviews: { id: string; company_name: string; role_title: string; status: string; scheduled_at: string | null }[];
  assignments: { id: string; staff_name: string; staff_code: string; is_active: boolean; assigned_at: string; ended_at: string | null; reason: string | null }[];
  subscriptions: { id: string; plan_name: string; status: string; starts_at: string | null; ends_at: string | null }[];
  activity: { id: string; action: string; actor_role: string | null; created_at: string }[];
}

interface StaffItem {
  id: string;
  staff_code: string;
  full_name: string;
  current_workload: number;
  max_capacity: number;
  status: string;
}

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="rounded-[10px] border border-[#E5E9F0] bg-[#F6F8FB] p-3">
      <p className="text-[11px] font-medium text-[#6B7280]">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-[#111827]">{value ?? "Not provided"}</p>
    </div>
  );
}

export default function AdminCustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Personal");
  const [staffId, setStaffId] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-customer-detail", id],
    queryFn: () => apiFetch<CustomerDetail>(`/api/v1/admin/customers/${id}`),
  });
  const { data: staffList = [] } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => apiFetch<StaffItem[]>("/api/v1/admin/staff"),
  });

  async function changeStatus(newStatus: string) {
    await apiFetch(`/api/v1/admin/customers/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus }),
    });
    refetch();
  }

  async function assignExecutive() {
    if (!staffId) return;
    await apiFetch("/api/v1/admin/assignments", {
      method: "POST",
      body: JSON.stringify({ customer_id: id, staff_id: staffId }),
    });
    setStaffId("");
    refetch();
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">
              {data?.personal.full_name || "Customer Profile"} ({data?.personal.customer_code})
            </h1>
            <p className="text-sm text-[#6B7280]">{data?.personal.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge label={data?.personal.status || "Loading"} variant={data?.personal.status === "Active" ? "verified" : "pending"} />
            <select
              value={data?.personal.status || ""}
              onChange={(e) => changeStatus(e.target.value)}
              className="h-9 rounded-[10px] border border-[#E5E9F0] bg-white px-2 text-xs"
            >
              <option value="Onboarding">Onboarding</option>
              <option value="Unassigned">Unassigned</option>
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Suspended">Suspended</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[#E5E9F0] pb-2">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-[8px] px-3 py-1.5 text-xs font-medium ${tab === t ? "bg-[#0B1F3A] text-white" : "text-[#6B7280] hover:bg-white"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
          {isLoading || !data ? (
            <p className="text-sm text-[#6B7280]">Loading profile...</p>
          ) : tab === "Personal" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Full Name" value={data.personal.full_name || "Not provided"} />
              <Field label="Customer Code" value={data.personal.customer_code} />
              <Field label="Email" value={data.personal.email} />
              <Field label="Phone" value={data.personal.phone} />
              <Field label="Location" value={data.personal.location} />
              <Field label="Registered" value={new Date(data.personal.created_at).toLocaleDateString("en-IN")} />
            </div>
          ) : tab === "Professional" ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Current Company" value={data.professional.current_company} />
                <Field label="Current Title" value={data.professional.current_title} />
                <Field label="Experience" value={data.professional.total_experience_years !== null ? `${data.professional.total_experience_years} years` : null} />
                <Field label="Notice Period" value={data.professional.notice_period_days !== null ? `${data.professional.notice_period_days} days` : null} />
                <Field label="Current Salary (INR)" value={data.professional.current_salary_inr ? `₹${data.professional.current_salary_inr.toLocaleString("en-IN")}` : null} />
                <Field label="Expected Salary (INR)" value={data.professional.expected_salary_inr ? `₹${data.professional.expected_salary_inr.toLocaleString("en-IN")}` : null} />
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-[#6B7280]">Declared Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.professional.skills.length === 0 ? <span className="text-xs text-[#6B7280]">None listed</span> : data.professional.skills.map((s) => (
                    <span key={s} className="rounded-full border border-[#E5E9F0] bg-[#F6F8FB] px-2.5 py-0.5 text-xs">{s}</span>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === "Preferences" ? (
            data.preferences ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Preferred Titles" value={data.preferences.preferred_titles.join(", ") || "—"} />
                <Field label="Preferred Locations" value={data.preferences.preferred_locations.join(", ") || "—"} />
                <Field label="Work Modes" value={data.preferences.work_modes.join(", ") || "—"} />
                <Field label="Excluded Companies" value={data.preferences.excluded_companies.join(", ") || "None"} />
                <Field label="Approval Setting" value={data.preferences.approval_mode === "all" ? "Approve every application" : "Approve sensitive declarations only"} />
                <Field label="Instructions" value={data.preferences.instructions} />
              </div>
            ) : <p className="text-sm text-[#6B7280]">Preferences not set yet.</p>
          ) : tab === "Resumes" ? (
            <div className="divide-y divide-[#E5E9F0]">
              {data.resumes.length === 0 ? <p className="text-sm text-[#6B7280]">No resumes uploaded.</p> : data.resumes.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-3 text-sm">
                  <span>v{r.version} — {r.file_name}</span>
                  <StatusBadge label={r.is_current ? "Current" : "Archived"} variant={r.is_current ? "verified" : "neutral"} />
                </div>
              ))}
            </div>
          ) : tab === "Applications" ? (
            <div className="divide-y divide-[#E5E9F0]">
              {data.applications.length === 0 ? <p className="text-sm text-[#6B7280]">No applications yet.</p> : data.applications.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-3 text-sm">
                  <span>{a.role_title} — {a.company_name}</span>
                  <StatusBadge label={a.status} variant={a.status === "Verified" ? "verified" : "pending"} />
                </div>
              ))}
            </div>
          ) : tab === "Interviews" ? (
            <div className="divide-y divide-[#E5E9F0]">
              {data.interviews.length === 0 ? <p className="text-sm text-[#6B7280]">No interviews yet.</p> : data.interviews.map((i) => (
                <div key={i.id} className="flex items-center justify-between py-3 text-sm">
                  <span>{i.role_title} — {i.company_name}</span>
                  <StatusBadge label={i.status} variant="progress" />
                </div>
              ))}
            </div>
          ) : tab === "Assignments" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[#E5E9F0] bg-[#F6F8FB] p-3">
                <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="h-9 flex-1 rounded-[8px] border border-[#E5E9F0] bg-white px-3 text-xs">
                  <option value="">Select executive to assign / reassign...</option>
                  {staffList.filter((s) => s.status === "active").map((s) => (
                    <option key={s.id} value={s.id}>{s.full_name} ({s.staff_code}) — {s.current_workload}/{s.max_capacity}</option>
                  ))}
                </select>
                <button type="button" onClick={assignExecutive} className="h-9 rounded-[8px] bg-[#0B1F3A] px-4 text-xs font-medium text-white">
                  Assign Executive
                </button>
              </div>
              <div className="divide-y divide-[#E5E9F0]">
                {data.assignments.length === 0 ? <p className="text-sm text-[#6B7280]">No assignment history.</p> : data.assignments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium">{a.staff_name} ({a.staff_code})</p>
                      <p className="text-xs text-[#6B7280]">{a.reason || "—"} · Assigned {new Date(a.assigned_at).toLocaleDateString("en-IN")}</p>
                    </div>
                    <StatusBadge label={a.is_active ? "Active Primary" : "Ended"} variant={a.is_active ? "verified" : "neutral"} />
                  </div>
                ))}
              </div>
            </div>
          ) : tab === "Subscriptions" ? (
            <div className="divide-y divide-[#E5E9F0]">
              {data.subscriptions.length === 0 ? <p className="text-sm text-[#6B7280]">No subscriptions yet.</p> : data.subscriptions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3 text-sm">
                  <span>{s.plan_name}</span>
                  <StatusBadge label={s.status} variant={s.status === "Active" ? "verified" : "pending"} />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[#E5E9F0]">
              {data.activity.length === 0 ? <p className="text-sm text-[#6B7280]">No activity logged.</p> : data.activity.map((l) => (
                <div key={l.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span>{l.action} ({l.actor_role || "system"})</span>
                  <span className="text-[#6B7280]">{new Date(l.created_at).toLocaleString("en-IN")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
