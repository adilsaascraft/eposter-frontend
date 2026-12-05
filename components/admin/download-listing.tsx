"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileX2,
  Hash,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  RotateCw,
  Search,
  UserRound,
  UsersRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  DOWNLOAD_CATEGORIES,
  buildCsv,
  downloadCsv,
  fetchSubmissions,
  formatDate,
  getStoredAdminKey,
  markAsDownloaded,
  readCache,
  triggerBrowserDownload,
  writeCache,
  type CategoryKey,
  type Submission,
} from "@/lib/admin-config";

const ALL_TYPES = "All Types";
const NOT_AVAILABLE = "Not Available";

const isNotAvailable = (value?: string) =>
  (value ?? "").trim().toLowerCase() === NOT_AVAILABLE.toLowerCase();

export function DownloadListing({ categoryKey }: { categoryKey: CategoryKey }) {
  const router = useRouter();
  const category = DOWNLOAD_CATEGORIES[categoryKey];
  const CategoryIcon = category.icon;

  const [authorized, setAuthorized] = useState(false);
  const [items, setItems] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});

  // =========================================================
  // LOAD DATA
  // =========================================================

  const load = useCallback(
    async (force = false) => {
      setError(null);

      if (!force) {
        const cached = readCache(categoryKey);
        if (cached) {
          setItems(cached);
          setLoading(false);
          return;
        }
      }

      setLoading(true);

      try {
        const data = await fetchSubmissions(category);
        setItems(data);
        writeCache(categoryKey, data);
      } catch (err: any) {
        setError(err?.message || "Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [category, categoryKey]
  );

  // Guard: must have logged in on /admin first
  useEffect(() => {
    if (!getStoredAdminKey()) {
      router.replace("/admin");
      return;
    }

    setAuthorized(true);
    load(false);
  }, [router, load]);

  // =========================================================
  // FILTERING
  // =========================================================

  // Real poster types only ("Not Available" is never offered as a filter)
  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      const t = (i.presentationDate ?? "").trim();
      if (t && !isNotAvailable(t)) set.add(t);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  // Dropdown is disabled when there is nothing meaningful to filter by
  // (e.g. every record has posterType === "Not Available")
  const filterDisabled = typeOptions.length === 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return items.filter((i) => {
      if (!filterDisabled && typeFilter !== ALL_TYPES) {
        if ((i.presentationDate ?? "").trim() !== typeFilter) return false;
      }

      if (!q) return true;

      return [
        i.presenterName,
        i.email,
        i.mobile,
        i.coAuthor,
        i.abstractNumber,
        i.posterTitle,
        i.posterType,
        i.presentationDate
      ].some((field) => (field ?? "").toLowerCase().includes(q));
    });
  }, [items, search, typeFilter, filterDisabled]);

  const downloadedCount = useMemo(
    () => items.filter((i) => i.isDownloaded).length,
    [items]
  );

  // =========================================================
  // EXPORT CSV (fetches the latest data, exports ALL records)
  // =========================================================

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);

    try {
      const latest = await fetchSubmissions(category);

      setItems(latest);
      writeCache(categoryKey, latest);

      const stamp = new Date().toISOString().slice(0, 10);
      downloadCsv(`${categoryKey}-${stamp}.csv`, buildCsv(latest));
    } catch (err: any) {
      setExportError(err?.message || "Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  // =========================================================
  // DOWNLOAD / RE-DOWNLOAD
  // =========================================================

  const handleDownload = async (item: Submission) => {
    const url = item.uploadPoster?.url;

    if (!url) {
      setCardErrors((p) => ({
        ...p,
        [item._id]: "No file URL available for this submission.",
      }));
      return;
    }

    setBusyId(item._id);
    setCardErrors((p) => {
      const { [item._id]: _removed, ...rest } = p;
      return rest;
    });

    // 1. Start the browser download using the injected file URL
    triggerBrowserDownload(url, item.uploadPoster?.originalName);

    // 2. Record it in the database (isDownloaded = true + timestamp)
    try {
      const result = await markAsDownloaded(category, item._id);

      setItems((prev) => {
        const next = prev.map((i) =>
          i._id === item._id
            ? {
                ...i,
                isDownloaded: result.isDownloaded,
                downloadedAt: result.downloadedAt,
              }
            : i
        );
        writeCache(categoryKey, next);
        return next;
      });
    } catch (err: any) {
      setCardErrors((p) => ({
        ...p,
        [item._id]:
          "File download started, but the status could not be saved. " +
          (err?.message || ""),
      }));
    } finally {
      setBusyId(null);
    }
  };

  // =========================================================
  // RENDER
  // =========================================================

  if (!authorized) {
    return (
      <AdminShell>
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-sky-700" />
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      badge={
        <>
          <CategoryIcon className="h-4 w-4" />
          {category.listingTitle}
        </>
      }
    >
      <div className="space-y-6">
        {/* ================= TOP BAR ================= */}
        <div className="flex flex-col gap-4 rounded-2xl border border-white bg-white/90 p-4 shadow-sm backdrop-blur sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${category.iconWrap}`}
              >
                <CategoryIcon className={`h-5 w-5 ${category.iconColor}`} />
              </div>

              <div>
                <h2 className="text-lg font-extrabold text-sky-950">
                  {category.listingTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  Total{" "}
                  <span className="font-bold text-sky-900">{items.length}</span>{" "}
                  submissions
                  {items.length > 0 && (
                    <>
                      {" · "}
                      <span className="font-bold text-emerald-700">
                        {downloadedCount}
                      </span>{" "}
                      downloaded
                    </>
                  )}
                  {(search.trim() || typeFilter !== ALL_TYPES) &&
                    !loading && (
                      <>
                        {" · "}showing{" "}
                        <span className="font-bold text-sky-900">
                          {filtered.length}
                        </span>
                      </>
                    )}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => router.push("/admin")}
                className="h-10 rounded-xl border-sky-200 bg-white px-4 font-semibold text-sky-800 hover:bg-sky-50"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>

              <Button
                variant="outline"
                onClick={() => load(true)}
                disabled={loading}
                className="h-10 rounded-xl border-sky-200 bg-white px-4 font-semibold text-sky-800 hover:bg-sky-50"
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>

              <Button
                onClick={handleExport}
                disabled={exporting || loading}
                className="h-10 rounded-xl border-0 bg-gradient-to-r from-emerald-600 to-teal-600 px-4 font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {exporting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                )}
                {exporting ? "Exporting..." : "Export Data"}
              </Button>
            </div>
          </div>

          {exportError && (
            <p className="flex items-start gap-1.5 text-xs font-medium text-red-600">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {exportError}
            </p>
          )}

          {/* Search + filter */}
          <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, mobile, abstract no. or title"
                className="h-11 rounded-xl border-slate-200 bg-white pl-9 text-sm"
              />
            </div>

            <Select
              value={filterDisabled ? ALL_TYPES : typeFilter}
              onValueChange={(v: string | null) => setTypeFilter(v ?? ALL_TYPES)}
              disabled={filterDisabled}
            >
              <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-white text-sm">
                <SelectValue placeholder="Filter by poster type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_TYPES}>{ALL_TYPES}</SelectItem>
                {typeOptions.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ================= LOADING ================= */}
        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-2xl border border-sky-100 bg-white p-5 shadow-sm"
              >
                <div className="h-5 w-3/4 rounded bg-slate-100" />
                <div className="mt-3 h-4 w-24 rounded-full bg-slate-100" />
                <div className="mt-5 space-y-3">
                  <div className="h-4 w-full rounded bg-slate-100" />
                  <div className="h-4 w-4/5 rounded bg-slate-100" />
                  <div className="h-4 w-3/4 rounded bg-slate-100" />
                </div>
                <div className="mt-6 h-10 w-full rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
        )}

        {/* ================= ERROR ================= */}
        {!loading && error && (
          <Card className="mx-auto max-w-md overflow-hidden rounded-3xl border border-red-100 bg-white shadow-lg">
            <CardContent className="p-7 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50">
                <AlertCircle className="h-9 w-9 text-red-500" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-slate-900">
                Unable to Load Submissions
              </h2>
              <p className="mt-2 text-sm leading-6 text-red-600">{error}</p>
              <Button
                onClick={() => load(true)}
                className="mt-6 h-11 w-full rounded-xl bg-red-600 font-bold text-white hover:bg-red-700"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Try Again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* ================= EMPTY ================= */}
        {!loading && !error && filtered.length === 0 && (
          <Card className="overflow-hidden rounded-3xl border border-white bg-white shadow-sm">
            <CardContent className="flex flex-col items-center px-5 py-14 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-100 to-indigo-100">
                <FileX2 className="h-10 w-10 text-sky-600" />
              </div>
              <h3 className="mt-5 text-lg font-extrabold text-sky-950">
                {items.length === 0 ? "No Submissions Yet" : "No Matches Found"}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {items.length === 0
                  ? "New submissions will appear here automatically."
                  : "Try a different search term or clear the filter."}
              </p>
            </CardContent>
          </Card>
        )}

        {/* ================= CARDS ================= */}
        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const busy = busyId === item._id;
              const downloaded = Boolean(item.isDownloaded);
              const hasFile = Boolean(item.uploadPoster?.url);
              const showType =
                item.posterType && !isNotAvailable(item.posterType);

              return (
                <Card
                  key={item._id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-white bg-white p-0 shadow-md shadow-sky-900/5 transition-all duration-300 hover:-translate-y-1 hover:border-sky-200 hover:shadow-xl hover:shadow-sky-900/10"
                >
                  <div className="h-1 w-full bg-gradient-to-r from-fuchsia-500 via-purple-500 to-sky-500 opacity-70 transition-opacity group-hover:opacity-100" />

                  <CardContent className="flex flex-1 flex-col p-5">
                    {/* Title + poster type */}
                    <div>
                      <h3 className="line-clamp-4 break-words text-base font-extrabold leading-6 text-sky-950">
                        {item.posterTitle}
                      </h3>

                      <p className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-purple-700">
                        {showType ? item.posterType : NOT_AVAILABLE}
                      </p>
                    </div>

                    {/* Details */}
                    <div className="mt-5 space-y-3">
                      <Detail
                        icon={UserRound}
                        wrap="bg-sky-50"
                        color="text-sky-600"
                        label="Presenter Name"
                        value={item.presenterName}
                      />
                      <Detail
                        icon={Mail}
                        wrap="bg-indigo-50"
                        color="text-indigo-600"
                        label="Email Address"
                        value={item.email}
                        breakAll
                      />
                      <Detail
                        icon={Phone}
                        wrap="bg-emerald-50"
                        color="text-emerald-600"
                        label="Mobile Number"
                        value={item.mobile}
                        breakAll
                      />
                      <Detail
                        icon={UsersRound}
                        wrap="bg-purple-50"
                        color="text-purple-600"
                        label="Presentation Date"
                        value={item.presentationDate?.trim() || "—"}
                      />
                      <Detail
                        icon={Hash}
                        wrap="bg-fuchsia-50"
                        color="text-fuchsia-600"
                        label="Abstract Number"
                        value={item.abstractNumber}
                      />
                    </div>

                    {/* Footer / download */}
                    <div className="mt-auto pt-5">
                      <div className="border-t border-slate-100 pt-4">
                        {downloaded && (
                          <div className="mb-3 flex flex-wrap items-center gap-2">
                            <Badge className="gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Already Downloaded
                            </Badge>
                            {item.downloadedAt && (
                              <span className="text-[11px] text-slate-400">
                                {formatDate(item.downloadedAt)}
                              </span>
                            )}
                          </div>
                        )}

                        <Button
                          onClick={() => handleDownload(item)}
                          disabled={busy || !hasFile}
                          className={
                            downloaded
                              ? "h-11 w-full rounded-xl border border-emerald-200 bg-white font-bold text-emerald-700 shadow-none hover:bg-emerald-50 disabled:opacity-50"
                              : "h-11 w-full rounded-xl border-0 bg-gradient-to-r from-sky-700 via-indigo-700 to-purple-700 font-bold text-white shadow-lg shadow-indigo-900/15 transition-all hover:opacity-95 disabled:opacity-50"
                          }
                        >
                          {busy ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              {downloaded ? "Re-Downloading..." : "Downloading..."}
                            </>
                          ) : downloaded ? (
                            <>
                              <RotateCw className="mr-2 h-4 w-4" />
                              Re-Download
                            </>
                          ) : (
                            <>
                              <Download className="mr-2 h-4 w-4" />
                              Download
                            </>
                          )}
                        </Button>

                        {!hasFile && (
                          <p className="mt-2 text-[11px] font-medium text-red-600">
                            File not available for this submission.
                          </p>
                        )}

                        {cardErrors[item._id] && (
                          <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium leading-4 text-red-600">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {cardErrors[item._id]}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

// =========================================================
// DETAIL ROW
// =========================================================

function Detail({
  icon: Icon,
  wrap,
  color,
  label,
  value,
  breakAll,
}: {
  icon: React.ComponentType<{ className?: string }>;
  wrap: string;
  color: string;
  label: string;
  value: string;
  breakAll?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${wrap}`}
      >
        <Icon className={`h-4 w-4 ${color}`} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p
          className={`mt-0.5 text-sm font-medium text-slate-700 ${
            breakAll ? "break-all" : "break-words"
          }`}
        >
          {value || "—"}
        </p>
      </div>
    </div>
  );
}
