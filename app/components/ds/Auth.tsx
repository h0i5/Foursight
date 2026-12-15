/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Children } from "react";
import { riseAt } from "./rise";
import { cn } from "@/app/lib/utils";

/**
 * Sign-in and sign-up layout. The nav bar already shows the logo, so the form leads with its
 * heading. On load each part rises in after the one above it, like /agents (riseAt). The form
 * can be used while it does. Email sign-in swaps the title and the form for each step (code,
 * account, username); the new step rises in the same way.
 */
export function AuthShell({ title, sub, children, footer }: { title: string; sub?: string; children: React.ReactNode; footer: React.ReactNode }) {
  const parts = Children.toArray(children);
  const first = sub ? 2 : 1;
  return (
    <div className="px-4 py-12 md:py-20 grid place-items-center">
      <div className="w-full max-w-sm">
        <h1 key={title} className="rise-in font-display text-3xl font-semibold tracking-tight" style={riseAt(0)}>
          {title}
        </h1>
        {sub && (
          <p key={sub} className="rise-in text-muted-foreground mt-2 text-pretty" style={riseAt(1)}>
            {sub}
          </p>
        )}
        <div className="mt-8">
          {/* Keyed by each part's own key, so a part that stays (the bot check) isn't remounted
              when the steps around it change, and a new step rises in. */}
          {parts.map((part, i) => (
            <div key={(part as { key?: React.Key }).key ?? i} className="rise-in" style={riseAt(first + i)}>
              {part}
            </div>
          ))}
        </div>
        <p className="rise-in mt-8 text-sm text-muted-foreground text-center" style={riseAt(first + parts.length)}>
          {footer}
        </p>
      </div>
    </div>
  );
}

export function GoogleButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-12 rounded-full border border-input font-semibold text-sm flex items-center justify-center gap-3 hover:bg-muted transition-colors"
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
      {label}
    </button>
  );
}

export function Or() {
  return (
    <div className="flex items-center gap-4 my-6 text-sm text-muted-foreground">
      <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function Field({ label, id, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium mb-2">
        {label}
      </label>
      <input
        id={id}
        name={id}
        className={cn(
          "w-full h-12 px-5 rounded-full bg-muted text-[15px] outline-none placeholder:text-muted-foreground focus:bg-background focus:ring-2 focus:ring-brand/40 transition"
        )}
        {...props}
      />
    </div>
  );
}

export function AuthLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="hit text-brand font-semibold hover:underline underline-offset-4">
      {children}
    </Link>
  );
}
