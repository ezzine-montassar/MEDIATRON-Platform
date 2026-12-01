"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./Button";
import { navLinks } from "@/lib/data/site";
import { cn } from "@/lib/utils";
import { authApi, type UserOut } from "@/lib/api";
import { HOME_BY_ROLE } from "@/components/auth/RoleGuard";

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [user, setUser] = useState<UserOut | null>(null);
  const pathname = usePathname();
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 50);
  });

  // Members/admins/lab heads browse the public site too (e.g. to check a
  // publication or member shows up correctly) — so unlike the dashboard's
  // AuthGuard, an anonymous visitor here is expected, not an error.
  useEffect(() => {
    authApi
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, [pathname]);

  const userHome = user ? (HOME_BY_ROLE[user.role] ?? "/dashboard") : null;
  const userLabel = user ? (user.first_name ?? user.email) : null;

  const isHome = pathname === "/";
  const isTransparent = isHome && !isScrolled;

  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        isTransparent
          ? "bg-transparent text-mist-50"
          : "border-b border-border bg-background/85 text-foreground backdrop-blur-xl",
      )}
    >
      <div className="mx-auto flex max-w-content items-center justify-between px-6 py-4 md:px-8">
        <Logo variant={isTransparent ? "light" : "auto"} />

        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "font-mono text-label uppercase tracking-wider transition-colors",
                  // Lime text is only safe over the dark transparent hero — elsewhere (solid
                  // navbar, which can be a light background) use the theme-safe accent instead.
                  isTransparent
                    ? cn("hover:text-primary", isActive && "text-primary")
                    : cn(
                        "hover:text-signal-700 dark:hover:text-signal-300",
                        isActive && "text-signal-700 dark:text-signal-300",
                      ),
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          {user && userHome ? (
            <Button href={userHome} size="md">
              {userLabel}
            </Button>
          ) : (
            <Button href="/login" size="md">
              Log in
            </Button>
          )}
        </div>

        <button
          className="focus-ring flex h-9 w-9 items-center justify-center md:hidden"
          aria-label="Toggle menu"
          onClick={() => setIsMobileOpen((open) => !open)}
        >
          {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden border-t border-border bg-background text-foreground md:hidden"
          >
            <nav className="flex flex-col gap-1 px-6 py-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileOpen(false)}
                  className="rounded-md px-3 py-3 font-mono text-label uppercase tracking-wider hover:bg-muted"
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-2 flex items-center justify-between px-3">
                <ThemeToggle />
                {user && userHome ? (
                  <Button href={userHome} size="md" onClick={() => setIsMobileOpen(false)}>
                    {userLabel}
                  </Button>
                ) : (
                  <Button href="/login" size="md" onClick={() => setIsMobileOpen(false)}>
                    Log in
                  </Button>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
