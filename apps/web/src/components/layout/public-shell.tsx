import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E9F0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#0B1F3A] text-sm font-bold text-white">
            AB
          </div>
          <span className="text-base font-semibold tracking-tight text-[#0B1F3A]">
            APPLY BRIDGE
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[#6B7280] md:flex">
          <Link href="/how-it-works" className="hover:text-[#111827]">How It Works</Link>
          <Link href="/services" className="hover:text-[#111827]">Services</Link>
          <Link href="/pricing" className="hover:text-[#111827]">Pricing</Link>
          <Link href="/about" className="hover:text-[#111827]">About</Link>
          <Link href="/faq" className="hover:text-[#111827]">FAQ</Link>
          <Link href="/contact" className="hover:text-[#111827]">Contact</Link>
        </nav>

        <div className="flex items-center gap-3">
          <Link href="/login" className="text-sm font-medium text-[#6B7280] hover:text-[#111827]">
            Login
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#142E52]"
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E5E9F0] bg-[#F6F8FB]">
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-4">
          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#0B1F3A] text-xs font-bold text-white">
                AB
              </div>
              <span className="font-semibold text-[#0B1F3A]">APPLY BRIDGE</span>
            </div>
            <p className="max-w-sm text-sm text-[#6B7280]">
              We build the bridge between where you work today and where you want to work tomorrow.
            </p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-[#111827]">Platform</p>
            <ul className="space-y-1.5 text-[#6B7280]">
              <li><Link href="/how-it-works" className="hover:text-[#111827]">How It Works</Link></li>
              <li><Link href="/services" className="hover:text-[#111827]">Services</Link></li>
              <li><Link href="/pricing" className="hover:text-[#111827]">Pricing</Link></li>
              <li><Link href="/contact" className="hover:text-[#111827]">Contact</Link></li>
            </ul>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-[#111827]">Legal (Draft)</p>
            <ul className="space-y-1.5 text-[#6B7280]">
              <li><Link href="/legal/terms" className="hover:text-[#111827]">Terms of Service</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#111827]">Privacy Policy</Link></li>
              <li><Link href="/legal/refund-policy" className="hover:text-[#111827]">Refund Policy</Link></li>
              <li><Link href="/legal/authorization" className="hover:text-[#111827]">Application Authorization</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-[#E5E9F0] pt-6 text-xs text-[#6B7280]">
          © {new Date().getFullYear()} APPLY BRIDGE. Your Career. Our Responsibility. Application volume depends on suitable vacancies and permitted channels; we never guarantee interviews or jobs.
        </div>
      </div>
    </footer>
  );
}
