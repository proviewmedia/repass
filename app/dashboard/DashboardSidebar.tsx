"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, X, LayoutDashboard, Users, Gift, Palette, Printer, Settings, type LucideIcon } from "lucide-react";
import { signOut } from "./actions";
import { BrandIcon } from "@/components/brand";

const NAV_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/customers", label: "Customers", icon: Users },
  { href: "/dashboard/rewards", label: "Rewards", icon: Gift },
  { href: "/dashboard/card-design", label: "Card Design", icon: Palette },
  { href: "/dashboard/signage", label: "Signage", icon: Printer },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const ITEM_CLASS =
  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] text-muted-foreground hover:bg-secondary hover:text-foreground";
const ACTIVE_ITEM_CLASS = "flex items-center gap-2.5 rounded-lg bg-[#eef0fe] px-3 py-2.5 text-[15px] font-semibold text-[#4545c2]";
const DARK_ITEM_CLASS =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] text-[#9aa8bf] hover:bg-white/5 hover:text-white";
const DARK_ACTIVE_ITEM_CLASS =
  "flex items-center gap-2.5 rounded-lg bg-white/10 px-3 py-2.5 text-[15px] font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]";

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  dark,
  onClick,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  dark?: boolean;
  onClick?: () => void;
}) {
  const className = dark ? (active ? DARK_ACTIVE_ITEM_CLASS : DARK_ITEM_CLASS) : active ? ACTIVE_ITEM_CLASS : ITEM_CLASS;
  return (
    <Link href={href} onClick={onClick} className={className}>
      <Icon className="h-4 w-4 shrink-0" />
      {label}
    </Link>
  );
}

function NavList({ dark, onNavigate }: { dark?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div role="navigation" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.href}
          href={item.href}
          label={item.label}
          icon={item.icon}
          active={item.href === "/dashboard/settings" ? pathname.startsWith(item.href) : pathname === item.href}
          dark={dark}
          onClick={onNavigate}
        />
      ))}
    </div>
  );
}

export default function DashboardSidebar({ businessName }: { businessName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Desktop sidebar — its own floating dark panel, never scrolls with page content */}
      <aside className="relative hidden w-60 shrink-0 flex-col overflow-hidden rounded-3xl bg-[#0b1a33] px-4 pb-4 pt-6 ring-1 ring-white/10 sm:flex sm:h-full sm:overflow-y-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(70%_80%_at_100%_0%,rgba(99,102,241,0.45)_0%,transparent_70%)]"
        />
        <div className="relative px-3 pb-6">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#a5b4fc]">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-white/10 text-white">
              <BrandIcon size={12} />
            </span>
            Repass Connect
          </div>
          <div className="mt-3 truncate text-[19px] font-semibold tracking-[-0.025em] text-white">{businessName}</div>
        </div>
        <div className="relative">
          <NavList dark />
        </div>
        <form action={signOut} className="relative mt-auto pt-6">
          <button type="submit" className={DARK_ITEM_CLASS}>
            Log out
          </button>
        </form>
      </aside>

      {/* Mobile top bar */}
      <div className="relative sm:hidden">
        <div className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-card px-4 py-3">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0b1a33] text-white">
              <BrandIcon size={13} />
            </span>
            <span className="truncate text-[18px] font-semibold tracking-[-0.025em]">{businessName}</span>
          </span>
          <button type="button" onClick={() => setOpen((v) => !v)} className="p-1.5 text-foreground" aria-label="Toggle navigation">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="absolute inset-x-0 top-full z-50 flex flex-col gap-1 border-b border-border bg-card px-4 py-3">
            <NavList onNavigate={() => setOpen(false)} />
            <form action={signOut} className="pt-2">
              <button type="submit" className={ITEM_CLASS}>
                Log out
              </button>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
