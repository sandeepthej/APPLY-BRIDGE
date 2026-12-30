"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("type=invite")) {
      window.location.replace(`/staff/accept-invite${window.location.hash}`);
    }
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginForm) {
    setServerError(null);
    if (!configured) {
      setServerError(
        "Supabase Auth is not configured. Start local Supabase or set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
      );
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
      setServerError("Signed in, but could not load user role from API.");
      return;
    }

    const meBody = await meResp.json();
    const role = meBody?.data?.role;
    if (role === "admin") router.push("/admin");
    else if (role === "staff") router.push("/staff");
    else router.push("/customer");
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
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">Sign in</h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Access your APPLY BRIDGE dashboard.
            </p>
          </div>

          {!configured && (
            <div className="mb-5 flex items-start gap-2.5 rounded-[10px] border border-[#FED7AA] bg-[#FFEDD5] p-3 text-xs text-[#C2410C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Auth Not Configured:</strong> Local Supabase is not
                connected yet. Configure <code>.env.local</code> to sign in.
              </div>
            </div>
          )}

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
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-[#111827]"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-[#111827]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register("password")}
                className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 w-full rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white transition-colors hover:bg-[#142E52] disabled:opacity-50"
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#6B7280]">
            New to APPLY BRIDGE?{" "}
            <Link href="/register" className="font-medium text-[#0B1F3A] hover:underline">
              Create a customer account
            </Link>
          </p>
          <p className="mt-2 text-center text-xs text-[#6B7280]">
            Invited executive?{" "}
            <Link href="/staff/login" className="font-medium text-[#0B1F3A] hover:underline">
              Login as Staff
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
