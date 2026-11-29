import React, { useState } from "react";
import { Menu, X } from "lucide-react";

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "translate", label: "Live Translate" },
  { id: "history", label: "History" },
  { id: "about", label: "About" },
];

export default function Navbar({ activePage, onNavigate, backendStatus }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOnline = backendStatus?.status === "ok";

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleSelect("home");
            }}
            className="flex items-center gap-2.5 text-slate-900 no-underline"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
              SB
            </span>
            <span className="text-base font-semibold tracking-tight">SignBridge</span>
          </a>
        </div>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const current = activePage === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={current ? "page" : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      current
                        ? "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
              isOnline
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                isOnline ? "bg-emerald-600" : "bg-amber-500"
              }`}
            />
            <span>{isOnline ? "Backend Connected" : "Backend Offline"}</span>
          </div>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile Primary"
          className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const current = activePage === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={current ? "page" : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${
                      current
                        ? "bg-teal-50 text-teal-800"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
