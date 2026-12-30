"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";

export default function AcceptStaffInvitePage() {
  const router = useRouter();
  const [email, setEmail] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const hash = window.location.hash;
    if (hash && hash.includes("access_token")) {
      const params = new URLSearchParams(hash.replace(/^#/, ""));
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");
      if (access_token && refresh_token) {
        supabase.auth.setSession({ access_token, refresh_token }).then(({ data }) => {
          if (data.user?.email) setEmail(data.user.email);
        });
        return;
      }
    }
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setEmail(data.user.email);
    });
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password and Confirm Password do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: pwErr } = await supabase.auth.updateUser({ password });
      if (pwErr) throw new Error(pwErr.message);

      await apiFetch("/api/v1/auth/staff-invite/accept", {
        method: "POST",
        body: JSON.stringify({ full_name: fullName, phone: phone || null }),
      });
      router.push("/staff");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not accept invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB] px-4 py-12">
      <div className="w-full max-w-md rounded-[12px] border border-[#E5E9F0] bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Accept Staff Invitation</h1>
        <p className="mt-1 text-sm text-[#6B7280]">
          Complete your profile and set your password to open your Staff Dashboard.
        </p>

        {error && (
          <div className="mt-4 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#111827]">Invited Email</label>
            <input
              readOnly
              value={email || "Loading invited email..."}
              className="h-10 w-full rounded-[10px] border border-[#E5E9F0] bg-[#F6F8FB] px-3 text-sm text-[#6B7280]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#111827]">Full Name</label>
            <input
              required
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#111827]">Mobile Number</label>
            <input
              required
              type="tel"
              placeholder="+91..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#111827]">Password</label>
            <input
              required
              minLength={8}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#111827]">Confirm Password</label>
            <input
              required
              minLength={8}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white disabled:opacity-50"
          >
            {submitting ? "Activating Staff Account..." : "Activate & Go to Staff Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
