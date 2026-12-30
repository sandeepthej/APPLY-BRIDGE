"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { createClient } from "@/lib/supabase/client";

export default function AdminSettingsPage() {
  const [qrUri, setQrUri] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function enrollMfa() {
    setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (error) {
      setMsg(error.message);
      return;
    }
    setFactorId(data.id);
    setQrUri(data.totp.qr_code);
  }

  async function verifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) setMsg(error.message);
    else {
      setMsg("Admin MFA (TOTP) enabled and verified!");
      setQrUri(null);
    }
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Admin Security & Settings</h1>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-[#0B1F3A]">
            <ShieldCheck className="h-5 w-5" /> Admin Multi-Factor Authentication (Phase 6)
          </div>
          <p className="text-sm text-[#6B7280]">
            Enroll a TOTP authenticator app before storing real customer data.
          </p>
          <button type="button" onClick={enrollMfa} className="rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white">
            Set up TOTP MFA
          </button>
          {qrUri && (
            <form onSubmit={verifyMfa} className="space-y-3 pt-2">
              <img src={qrUri} alt="TOTP QR Code" className="h-40 w-40 rounded border border-[#E5E9F0]" />
              <div className="flex gap-2">
                <input required placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
                <button type="submit" className="h-9 rounded-[10px] bg-[#15803D] px-4 text-xs font-medium text-white">Verify & Enable</button>
              </div>
            </form>
          )}
          {msg && <p className="text-xs font-medium text-[#0B1F3A]">{msg}</p>}
        </div>
      </div>
    </DashboardShell>
  );
}
