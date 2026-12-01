import Image from "next/image";
import { Sparkles } from "lucide-react";

interface AdminShellProps {
  badge?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared banner + heading + footer for every admin page. */
export function AdminShell({ badge, children }: AdminShellProps) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-gradient-to-br from-sky-50 via-white to-indigo-100">
      <header className="relative w-full overflow-hidden bg-slate-950">
        <Image
          src="/banner.webp"
          alt="46th Annual Conference AROICON 2026 - Beyond Cancer: Stories of Courage"
          width={1920}
          height={400}
          priority
          sizes="100vw"
          className="block h-auto max-h-[220px] w-full object-cover object-center sm:max-h-none"
        />
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-6 sm:px-6 sm:py-9 lg:px-8">
        <div className="mb-7 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white/80 px-4 py-2 shadow-sm backdrop-blur">
            <Sparkles className="h-4 w-4 text-purple-600" />
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-sky-800 sm:text-xs">
              Conference Administration
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-sky-950 sm:text-3xl md:text-4xl">
            46th Annual Conference AROICON 2026
          </h1>

          <p className="mt-2 text-sm font-semibold text-purple-700 sm:text-base">
            Beyond Cancer - Stories Of Courage
          </p>

          <div className="mx-auto mt-4 h-1 w-16 rounded-full bg-gradient-to-r from-fuchsia-500 via-purple-500 to-sky-500" />

          {badge && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white/80 px-4 py-2 text-xs font-bold text-sky-800 shadow-sm">
              {badge}
            </div>
          )}
        </div>

        {children}
      </main>

      <footer className="mt-auto border-t border-sky-100 bg-white/80 px-4 py-5 text-center backdrop-blur">
        <p className="text-sm font-bold text-sky-900">AROICON 2026</p>
        <p className="mt-1 text-xs text-slate-500">
          46th Annual Conference - Beyond Cancer: Stories Of Courage
        </p>
        <p className="mt-2 text-[11px] font-medium text-slate-400">
          Powered by SaaScraft Studio
        </p>
      </footer>
    </div>
  );
}
