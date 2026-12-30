"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  UserCircle,
  X,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  phaseBadge?: string;
}

interface DashboardShellProps {
  roleLabel: string;
  userEmail?: string;
  navItems: NavItem[];
  children: React.ReactNode;
}

export function DashboardShell({
  roleLabel,
  userEmail,
  navItems,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resolvedEmail, setResolvedEmail] = useState<string | undefined>(userEmail);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (userEmail) {
      setResolvedEmail(userEmail);
    }
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) {
        setResolvedEmail(data.user.email);
        apiFetch<NotificationItem[]>("/api/v1/notifications")
          .then(setNotifs)
          .catch(() => {});
      }
    });
  }, [userEmail]);

  const unreadCount = notifs.filter((n) => !n.is_read).length;

  async function markAllRead() {
    await apiFetch("/api/v1/notifications/read-all", { method: "PATCH" }).catch(() => {});
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  async function handleSignOut() {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-[#F6F8FB] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden border-r border-[#E5E9F0] bg-white transition-all duration-200 md:flex md:flex-col ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E5E9F0] px-4">
          <Link href="/" className="flex items-center gap-2 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#0B1F3A] text-sm font-bold text-white">
              AB
            </div>
            {!collapsed && (
              <span className="truncate text-sm font-semibold tracking-tight text-[#0B1F3A]">
                APPLY BRIDGE
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F6F8FB] hover:text-[#111827]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label={`${roleLabel} navigation`}>
          {navItems.map((item) => {
            const active = pathname === item.href;
            if (item.phaseBadge) {
              return (
                <div
                  key={item.href}
                  title={`Available in ${item.phaseBadge}`}
                  className="flex cursor-not-allowed items-center justify-between rounded-[10px] px-3 py-2 text-sm font-medium text-[#9CA3AF]"
                >
                  <span className="flex items-center gap-3 overflow-hidden">
                    <span className="shrink-0">{item.icon}</span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && (
                    <span className="rounded bg-[#F6F8FB] px-1.5 py-0.5 text-[10px] font-medium text-[#6B7280]">
                      {item.phaseBadge}
                    </span>
                  )}
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#0B1F3A] text-white"
                    : "text-[#6B7280] hover:bg-[#F6F8FB] hover:text-[#111827]"
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#E5E9F0] p-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-[#6B7280] hover:bg-[#F6F8FB] hover:text-[#111827]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-[#E5E9F0] px-4">
              <span className="text-sm font-semibold text-[#0B1F3A]">APPLY BRIDGE</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-[#6B7280]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const active = pathname === item.href;
                if (item.phaseBadge) {
                  return (
                    <div
                      key={item.href}
                      className="flex cursor-not-allowed items-center justify-between rounded-[10px] px-3 py-2 text-sm font-medium text-[#9CA3AF]"
                    >
                      <span className="flex items-center gap-3">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      <span className="rounded bg-[#F6F8FB] px-1.5 py-0.5 text-[10px] text-[#6B7280]">
                        {item.phaseBadge}
                      </span>
                    </div>
                  );
                }
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-[#0B1F3A] text-white"
                        : "text-[#6B7280] hover:bg-[#F6F8FB] hover:text-[#111827]"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-[#E5E9F0] p-3">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-[#6B7280] hover:bg-[#F6F8FB]"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#E5E9F0] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#6B7280] hover:bg-[#F6F8FB] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="rounded-full border border-[#E5E9F0] bg-[#F6F8FB] px-3 py-1 text-xs font-medium text-[#0B1F3A]">
              {roleLabel}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B7280]" />
              <input
                type="search"
                placeholder="Search..."
                aria-label="Search"
                className="h-9 w-56 rounded-[10px] border border-[#E5E9F0] bg-[#F6F8FB] pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative rounded-[10px] border border-[#E5E9F0] p-2 text-[#6B7280] hover:bg-[#F6F8FB] hover:text-[#111827]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#B91C1C] text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 rounded-[12px] border border-[#E5E9F0] bg-white p-3 shadow-lg">
                  <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-2">
                    <span className="text-xs font-semibold text-[#0B1F3A]">Notifications</span>
                    {unreadCount > 0 && (
                      <button type="button" onClick={markAllRead} className="text-[11px] text-[#0B1F3A] hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {notifs.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#6B7280]">No notifications yet.</p>
                    ) : (
                      notifs.map((n) => (
                        <div key={n.id} className={`rounded-[8px] p-2.5 text-xs ${n.is_read ? "bg-white text-[#6B7280]" : "bg-[#F6F8FB] text-[#111827]"}`}>
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 rounded-[10px] border border-[#E5E9F0] px-2.5 py-1.5">
              <UserCircle className="h-5 w-5 text-[#0B1F3A]" />
              <span className="hidden max-w-[180px] truncate text-xs font-medium text-[#111827] sm:inline">
                {resolvedEmail || "Not signed in"}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
