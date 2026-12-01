import {
  MonitorPlay,
  Mic,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";

// =========================================================
// TYPES
// =========================================================

export type CategoryKey = "eposters" | "orals" | "faculty-presentations";

export interface Submission {
  _id: string;
  presenterName: string;
  email: string;
  mobile: string;
  coAuthor?: string;
  abstractNumber: string;
  posterType: string;
  posterTitle: string;
  uploadPoster?: {
    key: string;
    originalName: string;
    mimeType: string;
    size: number;
    url: string | null;
  };
  emailNotification?: { status?: string };
  whatsappNotification?: { status?: string };
  isDownloaded?: boolean;
  downloadedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DownloadCategory {
  key: CategoryKey;
  title: string;
  listingTitle: string;
  description: string;
  /** Backend path, appended to NEXT_PUBLIC_API_URL */
  apiPath: string;
  /** Frontend listing page */
  route: string;
  icon: LucideIcon;
  iconWrap: string;
  iconColor: string;
}

// =========================================================
// CATEGORIES (single source of truth for all 3 flows)
// =========================================================

export const DOWNLOAD_CATEGORIES: Record<CategoryKey, DownloadCategory> = {
  eposters: {
    key: "eposters",
    title: "Download E-Poster",
    listingTitle: "E-Poster Downloads",
    description:
      "Browse every submitted E-Poster and download the presenter's PowerPoint file for the LCD display screens.",
    apiPath: "/api/eposters",
    route: "/admin/eposters-download",
    icon: MonitorPlay,
    iconWrap: "from-sky-100 to-indigo-100",
    iconColor: "text-sky-700",
  },
  orals: {
    key: "orals",
    title: "Download Oral",
    listingTitle: "Oral Presentation Downloads",
    description:
      "Access all oral presentation submissions and download each speaker's slide deck ahead of the scientific sessions.",
    apiPath: "/api/orals",
    route: "/admin/orals-download",
    icon: Mic,
    iconWrap: "from-fuchsia-100 to-purple-100",
    iconColor: "text-purple-700",
  },
  "faculty-presentations": {
    key: "faculty-presentations",
    title: "Download Faculty Presentation",
    listingTitle: "Faculty Presentation Downloads",
    description:
      "View faculty talks submitted for the conference and download their presentation files in one place.",
    apiPath: "/api/faculty-presentations",
    route: "/admin/faculty-presentations-download",
    icon: GraduationCap,
    iconWrap: "from-emerald-100 to-teal-100",
    iconColor: "text-emerald-700",
  },
};

export const CATEGORY_LIST = Object.values(DOWNLOAD_CATEGORIES);

// =========================================================
// API HELPERS
// =========================================================

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export const apiUrl = (path: string) => `${API_BASE}${path}`;

export async function fetchSubmissions(
  category: DownloadCategory
): Promise<Submission[]> {
  const res = await fetch(apiUrl(category.apiPath), { cache: "no-store" });

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON response
  }

  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Failed to load submissions.");
  }

  return Array.isArray(json.data) ? json.data : [];
}

export async function markAsDownloaded(
  category: DownloadCategory,
  id: string
): Promise<{ isDownloaded: boolean; downloadedAt: string | null }> {
  const res = await fetch(apiUrl(`${category.apiPath}/${id}/downloaded`), {
    method: "POST",
  });

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON response
  }

  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Failed to update download status.");
  }

  return json.data;
}

// =========================================================
// SESSION STORAGE (admin key + listing cache)
// =========================================================

export const ADMIN_KEY_STORAGE = "aroicon-admin-key";
const CACHE_PREFIX = "aroicon-download-cache:";

export function getStoredAdminKey(): string {
  try {
    return sessionStorage.getItem(ADMIN_KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function setStoredAdminKey(key: string) {
  try {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
  } catch {
    // storage unavailable
  }
}

export function clearAdminSession() {
  try {
    sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    Object.keys(DOWNLOAD_CATEGORIES).forEach((k) =>
      sessionStorage.removeItem(CACHE_PREFIX + k)
    );
  } catch {
    // storage unavailable
  }
}

export function readCache(key: CategoryKey): Submission[] | null {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as Submission[]) : null;
  } catch {
    return null;
  }
}

export function writeCache(key: CategoryKey, items: Submission[]) {
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(items));
  } catch {
    // storage unavailable / quota
  }
}

// =========================================================
// MISC
// =========================================================

export function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Triggers a browser download for a (cross-origin) file URL.
 * A plain anchor is used instead of fetch() so no S3 CORS config is needed.
 */
export function triggerBrowserDownload(url: string, filename?: string) {
  const a = document.createElement("a");
  a.href = url;
  if (filename) a.download = filename;
  a.rel = "noopener noreferrer";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// =========================================================
// CSV EXPORT
// =========================================================

const CSV_COLUMNS: { header: string; get: (i: Submission) => unknown }[] = [
  { header: "Presenter Name", get: (i) => i.presenterName },
  { header: "Email", get: (i) => i.email },
  { header: "Mobile", get: (i) => i.mobile },
  { header: "Co-Author", get: (i) => i.coAuthor },
  { header: "Abstract Number", get: (i) => i.abstractNumber },
  { header: "Poster Type", get: (i) => i.posterType },
  { header: "Title", get: (i) => i.posterTitle },
  { header: "File Name", get: (i) => i.uploadPoster?.originalName },
  { header: "File Size (KB)", get: (i) => i.uploadPoster ? Math.round(i.uploadPoster.size / 1024) : "" },
  { header: "File URL", get: (i) => i.uploadPoster?.url },
  { header: "Is Downloaded", get: (i) => (i.isDownloaded ? "Yes" : "No") },
  { header: "Downloaded At", get: (i) => formatDate(i.downloadedAt) },
  { header: "Email Status", get: (i) => i.emailNotification?.status },
  { header: "WhatsApp Status", get: (i) => i.whatsappNotification?.status },
  { header: "Submitted At", get: (i) => formatDate(i.createdAt) },
  { header: "Updated At", get: (i) => formatDate(i.updatedAt) },
  { header: "Record ID", get: (i) => i._id },
];

function csvCell(value: unknown): string {
  let v = value === null || value === undefined ? "" : String(value);

  // Neutralise spreadsheet formula injection (keep plain phone numbers intact)
  if (/^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-]?[\d\s()-]+$/.test(v))) {
    v = "'" + v;
  }

  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function buildCsv(items: Submission[]): string {
  const rows = [
    CSV_COLUMNS.map((c) => csvCell(c.header)).join(","),
    ...items.map((i) => CSV_COLUMNS.map((c) => csvCell(c.get(i))).join(",")),
  ];
  return rows.join("\r\n");
}

export function downloadCsv(filename: string, csv: string) {
  // BOM so Excel opens UTF-8 correctly
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  triggerBrowserDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
