import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ListOrdered,
  Radar,
  Network,
  ScrollText,
  Activity,
  AlertTriangle,
  MapPin,
  Moon,
  Sun,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Search,
} from "lucide-react";

import Logo, { LogoMark } from "./Logo";
import AmbientBackground from "./AmbientBackground";
import useTheme from "../hooks/useTheme";
import { MODEL } from "../constants";

// `match` lists the route prefixes that belong to each section, so a case
// file (/investigations/:id) keeps "Queue" marked as the current section.
const navItems = [
  { to: "/dashboard", label: "Queue", title: "Investigation queue", icon: ListOrdered, match: ["/dashboard", "/investigations", "/verification", "/human-review"] },
  { to: "/live", label: "Live ops", title: "Live operations", icon: Radar, match: ["/live"] },
  { to: "/rings", label: "Rings", title: "Ring network", icon: Network, match: ["/rings"] },
  { to: "/audit", label: "Audit log", title: "Audit log", icon: ScrollText, match: ["/audit"] },
  { to: "/metrics", label: "Metrics", title: "Model metrics", icon: Activity, match: ["/metrics"] },
  { to: "/failure-demo", label: "Failure demo", title: "Failure demo", icon: AlertTriangle, match: ["/failure-demo"] },
  { to: "/address-normalization", label: "Addresses", title: "Address normalization", icon: MapPin, match: ["/address-normalization"] },
  { to: "/about", label: "About", title: "About RingWatch", icon: Info, match: ["/about"] },
];

const ACCOUNT_ID = /^A\d{6}$/;

function useActiveItem(pathname) {
  return navItems.find((item) => item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`))) || null;
}

// Pages inside a section that need their own name in the top bar.
const SUB_TITLES = [
  ["/investigations/", "Case file"],
  ["/verification/", "Step-up verification"],
  ["/human-review/", "Human review"],
];

function pageTitle(pathname, active) {
  const sub = SUB_TITLES.find(([prefix]) => pathname.startsWith(prefix));
  return sub ? sub[1] : active?.title ?? "RingWatch";
}

// Jump straight to a case file by account ID (e.g. A025455). Ctrl/Cmd+K focuses it.
function AccountSearch() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const id = value.trim().toUpperCase();
    if (!ACCOUNT_ID.test(id)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setValue("");
    inputRef.current?.blur();
    navigate(`/investigations/${id}`);
  };

  return (
    <form onSubmit={submit} role="search" className="relative hidden sm:block">
      <label htmlFor="account-search" className="sr-only">
        Open an account by ID
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        id="account-search"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (invalid) setInvalid(false);
        }}
        placeholder="Open account ID"
        autoComplete="off"
        spellCheck="false"
        aria-invalid={invalid}
        aria-describedby={invalid ? "account-search-hint" : undefined}
        className={[
          "h-9 w-56 rounded-md border bg-card pl-9 pr-16 font-mono text-sm text-foreground placeholder:font-sans placeholder:text-muted-foreground",
          "transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0",
          invalid ? "border-destructive" : "border-border",
        ].join(" ")}
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-sm border border-border px-1.5 py-0.5 font-mono text-2xs text-muted-foreground">
        Ctrl K
      </kbd>
      {invalid && (
        <p id="account-search-hint" role="alert" className="absolute left-0 top-full mt-1 rounded-sm bg-foreground px-2 py-1 text-xs text-background shadow-lg">
          Use an account ID like A025455.
        </p>
      )}
    </form>
  );
}

export default function Layout() {
  const location = useLocation();
  const active = useActiveItem(location.pathname);
  const { isDark, toggle } = useTheme();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebarCollapsed") === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const navRef = useRef(null);
  const markerRef = useRef(null);

  const toggleSidebar = () => {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem("sidebarCollapsed", next ? "true" : "false");
      } catch {
        // Storage unavailable: the state still applies for this visit.
      }
      return next;
    });
  };

  // Close the phone drawer after navigating.
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  // The red tab marker slides to the current section. It is positioned
  // straight on the DOM node after layout, so no extra render is needed.
  const measure = useCallback(() => {
    const marker = markerRef.current;
    if (!marker) return;
    const el = navRef.current?.querySelector('[data-current="true"]');
    if (!el) {
      marker.style.opacity = "0";
      return;
    }
    marker.style.opacity = "1";
    marker.style.height = `${el.offsetHeight}px`;
    marker.style.transform = `translateY(${el.offsetTop}px)`;
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, active, sidebarCollapsed, mobileOpen]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const labelHidden = sidebarCollapsed ? "md:sr-only" : "";

  return (
    <div className="relative flex h-dvh overflow-hidden bg-background text-foreground">
      <AmbientBackground />

      {/* Phone drawer backdrop */}
      <div
        className={[
          "fixed inset-0 z-30 bg-foreground/30 transition-opacity duration-300 md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        ].join(" ")}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      {/* SIDEBAR: a drawer on phones, a rail on larger screens */}
      <aside
        id="app-sidebar"
        className={[
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-card",
          "transition-transform duration-300 ease-settle md:static md:z-10 md:translate-x-0 md:transition-[width]",
          mobileOpen ? "translate-x-0 shadow-xl" : "-translate-x-full",
          sidebarCollapsed ? "md:w-16" : "md:w-56",
        ].join(" ")}
        aria-label="Main navigation"
      >
        <div
          className={[
            "flex h-16 shrink-0 items-center border-b border-border",
            sidebarCollapsed ? "justify-between px-4 md:justify-center md:px-2" : "justify-between px-4",
          ].join(" ")}
        >
          <Link to="/" className={`rounded-md ${sidebarCollapsed ? "md:hidden" : ""}`} aria-label="RingWatch home">
            <Logo size="md" animate />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:flex"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav ref={navRef} className="relative flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden p-2">
          <span
            ref={markerRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-2 right-2 top-0 h-0 rounded-sm bg-accent opacity-0 shadow-[inset_3px_0_0_hsl(var(--primary))] transition-[transform,height,opacity] duration-[420ms] ease-settle"
          />
          {navItems.map((item) => {
            const current = active?.to === item.to;
            return (
              // Plain Link: NavLink drops aria-current when the URL is a
              // sub-page (a case file), but the section is still current.
              <Link
                key={item.to}
                to={item.to}
                data-current={current}
                aria-current={current ? "page" : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={[
                  "relative flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium transition-colors",
                  sidebarCollapsed ? "md:justify-center md:px-2 md:py-2.5" : "",
                  current ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className={`truncate ${labelHidden}`}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div
            className={`flex items-center gap-2 text-xs text-muted-foreground ${sidebarCollapsed ? "md:justify-center" : ""}`}
            title={`${MODEL.name}: ${MODEL.detail}`}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ok" aria-hidden="true" />
            <span className={labelHidden}>{MODEL.name} · artifacts loaded</span>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="relative z-10 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card px-4 md:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-controls="app-sidebar"
            aria-expanded={mobileOpen}
            className="-ml-1 flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <LogoMark className="h-6 w-6 md:hidden" />

          <p className="min-w-0 truncate text-sm text-muted-foreground">
            <span className="hidden sm:inline">Workspace / </span>
            <span className="font-semibold text-foreground">{pageTitle(location.pathname, active)}</span>
          </p>

          <div className="ml-auto flex items-center gap-2">
            <AccountSearch />
            <button
              type="button"
              onClick={toggle}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Light mode" : "Dark mode"}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <div className="p-4 md:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
