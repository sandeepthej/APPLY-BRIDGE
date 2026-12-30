"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Upload } from "lucide-react";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

interface PlanItem {
  id: string;
  name: string;
  price_inr: number;
  daily_application_limit: number;
  description: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [plans, setPlans] = useState<PlanItem[]>([]);

  const [consents, setConsents] = useState({ terms: false, privacy: false, auth: false });
  const [personal, setPersonal] = useState({ full_name: "", phone: "", location: "" });
  const [prof, setProf] = useState({
    current_company: "",
    current_title: "",
    total_experience_years: "2",
    current_salary_inr: "",
    expected_salary_inr: "1200000",
    notice_period_days: "30",
    skills: "Python, SQL, React",
  });
  const [prefs, setPrefs] = useState({
    preferred_titles: "Software Engineer",
    preferred_locations: "Bengaluru, Remote",
    work_modes: "remote, hybrid",
    excluded_companies: "",
    instructions: "",
    approval_mode: "sensitive_only",
  });
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploadedResumeName, setUploadedResumeName] = useState<string | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  useEffect(() => {
    apiFetch<{ onboarding_step: number; personal: typeof personal; professional: Record<string, unknown>; resume?: { file_name: string } }>("/api/v1/onboarding/state")
      .then((d) => {
        if (d.onboarding_step) setStep(Math.min(d.onboarding_step, 6));
        if (d.personal?.full_name) setPersonal({ full_name: d.personal.full_name, phone: d.personal.phone || "", location: d.personal.location || "" });
        if (d.resume?.file_name) setUploadedResumeName(d.resume.file_name);
      })
      .catch(() => {});

    fetch(`${API_BASE_URL}/api/v1/public/plans`)
      .then((r) => r.json())
      .then((j) => {
        if (Array.isArray(j?.data)) {
          setPlans(j.data);
          if (j.data[0]) setSelectedPlanId(j.data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  async function saveConsents() {
    setError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/onboarding/consent", {
        method: "POST",
        body: JSON.stringify({
          terms_accepted: consents.terms,
          privacy_accepted: consents.privacy,
          authorization_accepted: consents.auth,
        }),
      });
      setStep(2);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save consents.");
    } finally {
      setSaving(false);
    }
  }

  async function savePersonal() {
    setError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/onboarding/personal", { method: "PATCH", body: JSON.stringify(personal) });
      setStep(3);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save personal details.");
    } finally {
      setSaving(false);
    }
  }

  async function saveProfessional() {
    setError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/onboarding/professional", {
        method: "PATCH",
        body: JSON.stringify({
          current_company: prof.current_company || null,
          current_title: prof.current_title || null,
          total_experience_years: Number(prof.total_experience_years),
          current_salary_inr: prof.current_salary_inr ? Number(prof.current_salary_inr) : null,
          expected_salary_inr: Number(prof.expected_salary_inr),
          notice_period_days: Number(prof.notice_period_days),
          skills: prof.skills.split(",").map((s) => s.trim()).filter(Boolean),
          education: [],
          work_history: [],
        }),
      });
      if (prof.current_company && !prefs.excluded_companies) {
        setPrefs((p) => ({ ...p, excluded_companies: prof.current_company }));
      }
      setStep(4);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save professional details.");
    } finally {
      setSaving(false);
    }
  }

  async function savePreferences() {
    setError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/onboarding/preferences", {
        method: "PATCH",
        body: JSON.stringify({
          preferred_titles: prefs.preferred_titles.split(",").map((s) => s.trim()).filter(Boolean),
          preferred_locations: prefs.preferred_locations.split(",").map((s) => s.trim()).filter(Boolean),
          work_modes: prefs.work_modes.split(",").map((s) => s.trim()).filter(Boolean),
          excluded_companies: prefs.excluded_companies.split(",").map((s) => s.trim()).filter(Boolean),
          instructions: prefs.instructions || null,
          approval_mode: prefs.approval_mode,
        }),
      });
      setStep(5);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadResume() {
    if (!resumeFile) {
      if (uploadedResumeName) {
        setStep(6);
        return;
      }
      setError("Please select a PDF or DOCX resume.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("file", resumeFile);
      const token = await getAccessToken();
      const resp = await fetch(`${API_BASE_URL}/api/v1/onboarding/resume`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.error?.message || "Upload failed.");
      setUploadedResumeName(json.data.file_name);
      setStep(6);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Resume upload failed.");
    } finally {
      setSaving(false);
    }
  }

  async function completeOnboarding() {
    setError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/onboarding/complete", {
        method: "POST",
        body: JSON.stringify({ plan_id: selectedPlanId }),
      });
      router.push("/customer");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not complete onboarding.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-[12px] border border-[#E5E9F0] bg-white p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">Customer Onboarding</h1>
            <p className="text-xs text-[#6B7280]">Step {step} of 6 · Save & resume anytime</p>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <span key={n} className={`h-2 w-6 rounded-full ${n <= step ? "bg-[#0B1F3A]" : "bg-[#E5E9F0]"}`} />
            ))}
          </div>
        </div>

        {error && <div className="mb-4 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]">{error}</div>}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">1. Legal Agreements & Written Authorization</h2>
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={consents.terms} onChange={(e) => setConsents({ ...consents, terms: e.target.checked })} className="mt-1" />
              <span>I accept the Terms of Service (Draft v1.0).</span>
            </label>
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={consents.privacy} onChange={(e) => setConsents({ ...consents, privacy: e.target.checked })} className="mt-1" />
              <span>I accept the Privacy Policy (DPDP aligned, Draft v1.0).</span>
            </label>
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={consents.auth} onChange={(e) => setConsents({ ...consents, auth: e.target.checked })} className="mt-1" />
              <span>I grant written authorization to APPLY BRIDGE to apply for jobs on my behalf through permitted channels.</span>
            </label>
            <button onClick={saveConsents} disabled={saving} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
              {saving ? "Saving..." : "Accept & Continue"}
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">2. Personal Information</h2>
            <input placeholder="Full name" value={personal.full_name} onChange={(e) => setPersonal({ ...personal, full_name: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <input placeholder="Phone (+91...)" value={personal.phone} onChange={(e) => setPersonal({ ...personal, phone: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <input placeholder="City / Location" value={personal.location} onChange={(e) => setPersonal({ ...personal, location: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <button onClick={savePersonal} disabled={saving} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
              {saving ? "Saving..." : "Save & Continue"}
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">3. Professional Profile (Declared Facts)</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder="Current company" value={prof.current_company} onChange={(e) => setProf({ ...prof, current_company: e.target.value })} className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
              <input placeholder="Current title" value={prof.current_title} onChange={(e) => setProf({ ...prof, current_title: e.target.value })} className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
              <input type="number" placeholder="Total experience (years)" value={prof.total_experience_years} onChange={(e) => setProf({ ...prof, total_experience_years: e.target.value })} className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
              <input type="number" placeholder="Notice period (days)" value={prof.notice_period_days} onChange={(e) => setProf({ ...prof, notice_period_days: e.target.value })} className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
              <input type="number" placeholder="Current salary INR (optional)" value={prof.current_salary_inr} onChange={(e) => setProf({ ...prof, current_salary_inr: e.target.value })} className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
              <input type="number" placeholder="Expected salary INR" value={prof.expected_salary_inr} onChange={(e) => setProf({ ...prof, expected_salary_inr: e.target.value })} className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            </div>
            <input placeholder="Skills (comma-separated)" value={prof.skills} onChange={(e) => setProf({ ...prof, skills: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <button onClick={saveProfessional} disabled={saving} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
              {saving ? "Saving..." : "Save & Continue"}
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">4. Job Preferences & Exclusions</h2>
            <input placeholder="Preferred job titles (comma-separated)" value={prefs.preferred_titles} onChange={(e) => setPrefs({ ...prefs, preferred_titles: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <input placeholder="Preferred locations (comma-separated)" value={prefs.preferred_locations} onChange={(e) => setPrefs({ ...prefs, preferred_locations: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <input placeholder="Excluded companies (e.g., current employer)" value={prefs.excluded_companies} onChange={(e) => setPrefs({ ...prefs, excluded_companies: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <select value={prefs.approval_mode} onChange={(e) => setPrefs({ ...prefs, approval_mode: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm">
              <option value="sensitive_only">Approve only sensitive declarations & salary commitments</option>
              <option value="all">Approve every prepared application before submission</option>
            </select>
            <textarea placeholder="Additional instructions for your executive" value={prefs.instructions} onChange={(e) => setPrefs({ ...prefs, instructions: e.target.value })} className="w-full rounded-[10px] border border-[#E5E9F0] p-3 text-sm" rows={3} />
            <button onClick={savePreferences} disabled={saving} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
              {saving ? "Saving..." : "Save & Continue"}
            </button>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">5. Upload Resume (PDF or DOCX, max 5 MB)</h2>
            {uploadedResumeName && (
              <div className="flex items-center gap-2 rounded-[10px] border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs text-[#15803D]">
                <CheckCircle2 className="h-4 w-4" /> Current resume: {uploadedResumeName}
              </div>
            )}
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-[#E5E9F0] bg-[#F6F8FB] p-8 text-sm text-[#6B7280]">
              <Upload className="mb-2 h-6 w-6 text-[#0B1F3A]" />
              <span>{resumeFile ? resumeFile.name : "Click to select PDF or DOCX"}</span>
              <input type="file" accept=".pdf,.docx" className="hidden" onChange={(e) => setResumeFile(e.target.files?.[0] || null)} />
            </label>
            <button onClick={uploadResume} disabled={saving} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
              {saving ? "Uploading..." : "Save & Continue"}
            </button>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">6. Select Plan & Enter Unassigned Queue</h2>
            <p className="text-xs text-[#6B7280]">
              A Pending subscription is created and activated by Admin (or via Razorpay in Phase 9).
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {plans.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlanId(p.id)}
                  className={`rounded-[10px] border p-4 text-left ${selectedPlanId === p.id ? "border-[#0B1F3A] bg-[#F6F8FB]" : "border-[#E5E9F0]"}`}
                >
                  <p className="font-semibold text-[#0B1F3A]">{p.name}</p>
                  <p className="mt-1 text-lg font-semibold">₹{p.price_inr}/mo</p>
                  <p className="mt-1 text-xs text-[#6B7280]">Up to {p.daily_application_limit}/day</p>
                </button>
              ))}
            </div>
            <button onClick={completeOnboarding} disabled={saving || !selectedPlanId} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
              {saving ? "Completing..." : "Finish Onboarding"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
