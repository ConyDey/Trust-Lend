"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, type Role } from "@/lib/auth";

const links: Record<Role, { href: string; label: string }[]> = {
  applicant: [{ href: "/applicant", label: "Dashboard" }],
  officer: [{ href: "/officer", label: "Review queue" }],
  admin: [{ href: "/admin", label: "Audit" }],
};

export function Nav() {
  const { role, ready, logout } = useAuth();
  const router = useRouter();

  return (
    <nav className="border-b border-brand/10 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold text-brand">
          TrustLend
        </Link>
        {ready && (
          <div className="flex items-center gap-4 text-sm">
            {role ? (
              <>
                {links[role].map((l) => (
                  <Link key={l.href} href={l.href}>
                    {l.label}
                  </Link>
                ))}
                <button
                  className="text-brand underline"
                  onClick={() => {
                    logout();
                    router.push("/");
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link href="/login">Login</Link>
                <Link href="/register">Register</Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
