"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Briefcase } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const staffLoginSchema = z.object({
  email: z.string().email("Enter your invited staff email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type StaffLoginForm = z.infer<typeof staffLoginSchema>;

export default function StaffLoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StaffLoginForm>({
    resolver: zodResolver(staffLoginSchema),
  });

  async function onSubmit(values: StaffLoginForm) {
    setServerError(null);
    if (!configured) {
      setServerError("Supabase Auth is not configured.");
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error || !data.session) {
      setServerError(error?.message || "Invalid email or password.");
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    const meResp = await fetch(`${apiUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    });

    if (!meResp.ok) {
      await supabase.auth.signOut();
      setServerError("Access denied: this account does not have an active staff invitation.");
      return;
    }

    const meBody = await meResp.json();
    const role = meBody?.data?.role;
    const staffStatus = meBody?.data?.staff_status;

    if (role !== "staff") {
      await supabase.auth.signOut();
      setServerError("Access denied: Staff Login is restricted to invited Job Application Executives only.");
      return;
    }

    if (staffStatus === "pending") {
      router.push("/staff/accept-invite");
      return;
    }

    router.push("/staff");
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F6F8FB] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#6B7280] hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to APPLY BRIDGE
        </Link>

        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E9F0] bg-[#F6F8FB] px-2.5 py-1 text-xs font-medium text-[#0B1F3A]">
              <Briefcase className="h-3.5 w-3.5" />
              Staff Portal
            </div>
            <h1 className="mt-3 text-2xl font-semibold text-[#0B1F3A]">Login as Staff</h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Restricted to invited APPLY BRIDGE executives only.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-[#111827]">
                Invited Staff Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
              />
              {errors.email && <p className="mt-1 text-xs text-[#B91C1C]">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-[#111827]">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register("password")}
                className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
              />
              {errors.password && <p className="mt-1 text-xs text-[#B91C1C]">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 w-full rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white transition-colors hover:bg-[#142E52] disabled:opacity-50"
            >
              {isSubmitting ? "Verifying staff access..." : "Sign in as Staff"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#6B7280]">
            Customer or Admin?{" "}
            <Link href="/login" className="font-medium text-[#0B1F3A] hover:underline">
              Use standard Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
