import React, { useState } from "react";
import {
  Camera,
  Database,
  History,
  Home,
  Info,
  Menu,
  Radio,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "home", label: "Dashboard", icon: Home },
  { id: "translate", label: "Live Translate", icon: Camera },
  { id: "collect", label: "Collect Dataset", icon: Database },
  { id: "history", label: "History", icon: History },
  { id: "about", label: "About", icon: Info },
];

export default function Navbar({ activePage, onNavigate, backendStatus }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOnline = backendStatus?.status === "ok";
  const v2WordReady = Boolean(backendStatus?.models?.word_v2?.loaded);
  const v1WordReady = Boolean(backendStatus?.models?.word_rf?.loaded);

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#2B3B54] bg-[#141F31] p-4 lg:flex">
        <div className="space-y-6">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleSelect("home");
            }}
            className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-[#F8FAFC] no-underline transition-colors hover:bg-[#1D2A3D]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1] text-sm font-bold text-[#F8FAFC] shadow-sm">
              SB
            </span>
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-[#F8FAFC]">SignBridge</div>
              <div className="text-[11px] font-medium text-[#94A3B8]">ISL Assistant</div>
            </div>
          </a>

          <nav aria-label="Primary" className="space-y-1">
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const current = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={current ? "page" : undefined}
                      onClick={() => handleSelect(item.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        current
                          ? "border border-[#6366F1]/50 bg-[#6366F1]/15 text-[#F8FAFC]"
                          : "border border-transparent text-[#94A3B8] hover:bg-[#1D2A3D] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          current ? "text-[#14B8A6]" : "text-[#94A3B8]"
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                      {current && (
                        <span
                          aria-hidden="true"
                          className="ml-auto h-1.5 w-1.5 rounded-full bg-[#14B8A6]"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="space-y-2.5 rounded-xl border border-[#2B3B54] bg-[#1D2A3D] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              System Status
            </span>
            <Radio
              className={`h-3.5 w-3.5 ${isOnline ? "text-[#14B8A6]" : "text-amber-400"}`}
              aria-hidden="true"
            />
          </div>
          <div
            className={`inline-flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              isOnline
                ? "border-[#14B8A6]/40 bg-[#14B8A6]/15 text-[#5EEAD4]"
                : "border-amber-500/40 bg-amber-500/15 text-amber-200"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${isOnline ? "bg-[#14B8A6]" : "bg-amber-400"}`}
            />
            <span>{isOnline ? "Backend Connected" : "Backend Offline"}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>Active Classifier</span>
            <span className="font-mono font-semibold text-[#F8FAFC]">
              {v2WordReady ? "V2 Ready" : v1WordReady ? "V1 Fallback" : "Unavailable"}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Header */}
      <header className="sticky top-0 z-40 border-b border-[#2B3B54] bg-[#141F31]/95 backdrop-blur-sm lg:hidden">
        <div className="mx-auto flex items-center justify-between gap-3 px-4 py-3">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleSelect("home");
            }}
            className="flex items-center gap-2.5 text-[#F8FAFC] no-underline"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6366F1] text-sm font-bold text-[#F8FAFC]">
              SB
            </span>
            <span className="text-base font-bold tracking-tight">SignBridge</span>
          </a>

          <div className="flex items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                isOnline
                  ? "border-[#14B8A6]/40 bg-[#14B8A6]/15 text-[#5EEAD4]"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-200"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${isOnline ? "bg-[#14B8A6]" : "bg-amber-400"}`}
              />
              <span>{isOnline ? "Online" : "Offline"}</span>
            </div>

            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-[#2B3B54] bg-[#1D2A3D] p-2 text-[#F8FAFC] hover:bg-[#24344B]"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-nav-menu"
            aria-label="Mobile Primary"
            className="border-t border-[#2B3B54] bg-[#141F31] px-4 py-3"
          >
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const current = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={current ? "page" : undefined}
                      onClick={() => handleSelect(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                        current
                          ? "border border-[#6366F1]/50 bg-[#6366F1]/15 text-[#F8FAFC]"
                          : "text-[#94A3B8] hover:bg-[#1D2A3D] hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${current ? "text-[#14B8A6]" : "text-[#94A3B8]"}`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </header>
    </>
  );
}
