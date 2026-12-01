"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  CATEGORY_LIST,
  apiUrl,
  clearAdminSession,
  fetchSubmissions,
  getStoredAdminKey,
  setStoredAdminKey,
  writeCache,
  type DownloadCategory,
} from "@/lib/admin-config";

export default function AdminPage() {
  const router = useRouter();

  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);

  const [checking, setChecking] = useState(true); // restoring session
  const [loggingIn, setLoggingIn] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Per-card state for "Go To Download"
  const [loadingCard, setLoadingCard] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{
    key: string;
    message: string;
  } | null>(null);

  // =========================================================
  // VERIFY ADMIN KEY
  // =========================================================

  const verifyKey = useCallback(async (key: string) => {
    setLoggingIn(true);
    setError(null);

    try {
      const res = await fetch(apiUrl("/api/admin/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
        cache: "no-store",
      });

      let json: any = null;
      try {
        json = await res.json();
      } catch {
        // Non-JSON response
      }

      if (res.status === 401) {
        clearAdminSession();
        setAuthed(false);
        setError("Invalid admin key. Please try again.");
        return;
      }

      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Unable to verify admin key.");
      }

      setStoredAdminKey(key);
      setAuthed(true);
    } catch (err: any) {
      setAuthed(false);
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setLoggingIn(false);
      setChecking(false);
    }
  }, []);

  // =========================================================
  // RESTORE SESSION
  // =========================================================

  useEffect(() => {
    const saved = getStoredAdminKey();

    if (saved) {
      verifyKey(saved);
    } else {
      setChecking(false);
    }
  }, [verifyKey]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const key = keyInput.trim();
    if (key) verifyKey(key);
  };

  const handleLogout = () => {
    clearAdminSession();
    setAuthed(false);
    setKeyInput("");
    setError(null);
  };

  // =========================================================
  // GO TO DOWNLOAD  →  call the card's GET api, then navigate
  // =========================================================

  const handleGoToDownload = async (category: DownloadCategory) => {
    setLoadingCard(category.key);
    setCardError(null);

    try {
      const data = await fetchSubmissions(category);
      writeCache(category.key, data); // listing page renders instantly from this
      router.push(category.route);
    } catch (err: any) {
      setCardError({
        key: category.key,
        message: err?.message || "Failed to load submissions.",
      });
    } finally {
      // Always reset: when the user comes back via the browser Back button
      // this page may be restored with its old state still in memory.
      setLoadingCard(null);
    }
  };

  // Also reset when the page is restored from the browser back/forward cache
  useEffect(() => {
    const onPageShow = () => {
      setLoadingCard(null);
      setCardError(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // =========================================================
  // PAGE
  // =========================================================

  const showLogin = !checking && !authed;
  const showDashboard = !checking && authed;

  return (
    <AdminShell
      badge={
        <>
          <Download className="h-4 w-4" />
          Presentation Download Center
        </>
      }
    >
      {/* ================= SESSION CHECK ================= */}
      {checking && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-sky-700" />
        </div>
      )}

      {/* ================= ADMIN LOGIN ================= */}
      {showLogin && (
        <div className="mx-auto max-w-md">
          <Card className="relative overflow-hidden rounded-3xl border border-white bg-white/95 p-0 shadow-xl shadow-sky-900/10">
            <div className="h-1.5 w-full bg-gradient-to-r from-fuchsia-500 via-purple-500 to-sky-500" />

            <CardContent className="p-5 sm:p-7">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 shadow-inner">
                <ShieldCheck className="h-9 w-9 text-sky-700" />
              </div>

              <div className="mt-5 text-center">
                <h2 className="text-xl font-extrabold text-sky-950 sm:text-2xl">
                  Admin Access Required
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Enter your secure admin key to access the presentation
                  download center.
                </p>
              </div>

              <form onSubmit={handleUnlock} className="mt-6 space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="admin-key"
                    className="text-sm font-semibold text-slate-700"
                  >
                    Admin Security Key
                  </label>

                  <div className="group flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 transition-all focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-100">
                    <KeyRound className="h-5 w-5 shrink-0 text-slate-400 group-focus-within:text-sky-600" />

                    <Input
                      id="admin-key"
                      type={showKey ? "text" : "password"}
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="Enter your admin key"
                      autoComplete="current-password"
                      className="h-11 border-0 bg-transparent px-0 text-sm text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:ring-0"
                    />

                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => !prev)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-sky-50 hover:text-sky-700"
                      aria-label={showKey ? "Hide admin key" : "Show admin key"}
                    >
                      {showKey ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <p className="text-xs font-medium leading-5 text-red-700">
                      {error}
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={!keyInput.trim() || loggingIn}
                  className="h-12 w-full rounded-xl border-0 bg-gradient-to-r from-sky-700 via-indigo-700 to-purple-700 font-bold text-white shadow-lg shadow-indigo-900/15 transition-all hover:-translate-y-0.5 hover:opacity-95 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loggingIn ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      Access Download Center
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

              <div className="mt-5 flex items-center justify-center gap-2 border-t border-slate-100 pt-4">
                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                <p className="text-[11px] font-medium text-slate-400">
                  Secure access for authorized administrators
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= DOWNLOAD CARDS ================= */}
      {showDashboard && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 rounded-2xl border border-white bg-white/90 p-4 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="text-lg font-extrabold text-sky-950">
                Download Center
              </h2>
              <p className="text-xs text-slate-500">
                Choose a category to view submissions and download the
                presentation files.
              </p>
            </div>

            <Button
              variant="outline"
              onClick={handleLogout}
              className="h-10 rounded-xl border-sky-200 bg-white px-4 font-semibold text-sky-800 hover:bg-sky-50"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_LIST.map((category) => {
              const Icon = category.icon;
              const isLoading = loadingCard === category.key;
              const thisError =
                cardError?.key === category.key ? cardError.message : null;

              return (
                <Card
                  key={category.key}
                  className="group relative flex flex-col overflow-hidden rounded-3xl border border-white bg-white p-0 shadow-lg shadow-sky-900/5 transition-all duration-300 hover:-translate-y-1 hover:border-sky-200 hover:shadow-xl hover:shadow-sky-900/10"
                >
                  <div className="h-1.5 w-full bg-gradient-to-r from-fuchsia-500 via-purple-500 to-sky-500 opacity-70 transition-opacity group-hover:opacity-100" />

                  <CardHeader className="px-6 pt-6">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${category.iconWrap}`}
                    >
                      <Icon className={`h-7 w-7 ${category.iconColor}`} />
                    </div>

                    <CardTitle className="mt-4 text-lg font-extrabold text-sky-950">
                      {category.title}
                    </CardTitle>

                    <CardDescription className="text-sm leading-6 text-slate-500">
                      {category.description}
                    </CardDescription>
                  </CardHeader>

                  <CardFooter className="mt-auto flex-col items-stretch gap-2 border-0 bg-transparent px-6 pb-6">
                    <Button
                      onClick={() => handleGoToDownload(category)}
                      disabled={loadingCard !== null}
                      className="h-11 w-full rounded-xl border-0 bg-gradient-to-r from-sky-700 via-indigo-700 to-purple-700 font-bold text-white shadow-lg shadow-indigo-900/15 transition-all hover:opacity-95 disabled:opacity-60"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Loading...
                        </>
                      ) : (
                        <>
                          Go To Download
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>

                    {thisError && (
                      <p className="flex items-start gap-1.5 text-[11px] font-medium leading-4 text-red-600">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {thisError}
                      </p>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
