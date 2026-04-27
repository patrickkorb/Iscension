'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

function CanvasIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9.5" y="1" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="1" y="9.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9.5" y="9.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function TodayIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="7" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 8.5l2.2 2.2 3.8-4.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface NavItemProps {
  href: string;
  label: string;
  active: boolean;
  children: React.JSX.Element;
}

function NavItem({ href, label, active, children }: NavItemProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`
        flex items-center h-10 rounded-lg overflow-hidden
        transition-colors duration-150 no-underline
        ${active ? 'bg-foreground/[0.08] text-foreground' : 'text-muted hover:bg-foreground/[0.04]'}
      `}
    >
      <span className="w-10 h-10 flex items-center justify-center shrink-0">
        {children}
      </span>
      <span className="text-base font-medium tracking-tight whitespace-nowrap opacity-0 -translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-[170ms] ease-out">
        {label}
      </span>
    </Link>
  );
}

// ── Desktop sidebar (md+) ─────────────────────────────────────────────────────

function DesktopSidebar({ pathname }: { pathname: string }) {
  return (
    <div className="group hidden md:flex fixed left-0 top-0 h-screen w-[52px] hover:w-[188px] transition-[width] duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)] bg-sidebar backdrop-blur-xl border-r border-border z-[2000] overflow-hidden flex-col shadow-[2px_0_16px_rgba(0,0,0,0.04)]">
      {/* Logo */}
      <div className="h-[58px] flex items-center shrink-0">
        <div className="w-[52px] h-[58px] flex items-center justify-center shrink-0 text-foreground">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M10 2L18 6.5V13.5L10 18L2 13.5V6.5L10 2Z" fill="currentColor" />
          </svg>
        </div>
        <span className="font-serif text-[17px] text-foreground tracking-tight whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-[160ms]">
          Iscension
        </span>
      </div>

      <div className="h-px bg-border mx-2.5 mb-1.5" />

      <nav className="flex flex-col gap-0.5 px-1.5 pt-1">
        <NavItem href="/" label="Canvas" active={pathname === '/'}>
          <CanvasIcon />
        </NavItem>
        <NavItem href="/daily" label="Today" active={pathname === '/daily'}>
          <TodayIcon />
        </NavItem>
      </nav>
    </div>
  );
}

// ── Mobile bottom nav ─────────────────────────────────────────────────────────

function MobileNav({ pathname }: { pathname: string }) {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 flex items-center justify-around bg-sidebar border-t border-border z-[2000]">
      <Link
        href="/"
        aria-label="Canvas"
        className={`flex flex-col items-center gap-1 px-6 py-2 rounded-xl transition-colors duration-150 ${pathname === '/' ? 'text-foreground' : 'text-muted'}`}
      >
        <CanvasIcon />
        <span className="text-[10px] font-medium tracking-tight">Canvas</span>
      </Link>
      <Link
        href="/daily"
        aria-label="Today"
        className={`flex flex-col items-center gap-1 px-6 py-2 rounded-xl transition-colors duration-150 ${pathname === '/daily' ? 'text-foreground' : 'text-muted'}`}
      >
        <TodayIcon />
        <span className="text-[10px] font-medium tracking-tight">Today</span>
      </Link>
    </nav>
  );
}

// ── Export ────────────────────────────────────────────────────────────────────

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <>
      <DesktopSidebar pathname={pathname} />
      <MobileNav pathname={pathname} />
    </>
  );
}
