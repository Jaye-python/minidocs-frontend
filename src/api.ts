export const TOKEN_KEY = "minidocs_token";
export const EMAIL_KEY = "minidocs_email";

const API_BASE = (import.meta as { env?: { VITE_API_BASE?: string } }).env
  ?.VITE_API_BASE ?? "";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export type SharePermission = "view" | "edit";

export interface DocumentSummary {
  id: number;
  title: string;
  role: "owner" | "editor" | "viewer";
  owner_email: string;
  updated_at: string;
}

export interface DocumentDetail extends DocumentSummary {
  content_html: string;
}

export interface Share {
  id: number;
  user_email: string;
  permission: SharePermission;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token === null) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EMAIL_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

export function getStoredEmail(): string | null {
  return localStorage.getItem(EMAIL_KEY);
}

export function setStoredEmail(email: string | null): void {
  if (email === null) localStorage.removeItem(EMAIL_KEY);
  else localStorage.setItem(EMAIL_KEY, email);
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; formData?: FormData } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.formData ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });

  if (response.status === 401 && !path.startsWith("/api/auth/login")) {
    setToken(null);
    window.location.assign("/login");
    throw new ApiError(401, "Session expired, please sign in again.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as
    | { detail?: string }
    | null;
  if (!response.ok) {
    throw new ApiError(response.status, payload?.detail ?? "Request failed");
  }
  return payload as T;
}

export const api = {
  async login(email: string, password: string): Promise<string> {
    const body = await request<{ access_token: string }>("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setToken(body.access_token);
    return body.access_token;
  },

  async me(): Promise<{ id: number; email: string }> {
    return request("/api/auth/me");
  },

  async listDocuments(): Promise<DocumentSummary[]> {
    return request("/api/documents");
  },

  async getDocument(id: number): Promise<DocumentDetail> {
    return request(`/api/documents/${id}`);
  },

  async createDocument(title?: string): Promise<DocumentDetail> {
    return request("/api/documents", { method: "POST", body: { title } });
  },

  async updateDocument(
    id: number,
    changes: { title?: string; content_html?: string },
  ): Promise<DocumentDetail> {
    return request(`/api/documents/${id}`, { method: "PATCH", body: changes });
  },

  async deleteDocument(id: number): Promise<void> {
    return request(`/api/documents/${id}`, { method: "DELETE" });
  },

  async importFile(file: File): Promise<DocumentDetail> {
    const formData = new FormData();
    formData.append("file", file);
    return request("/api/documents/import", { method: "POST", formData });
  },

  async listShares(documentId: number): Promise<Share[]> {
    return request(`/api/documents/${documentId}/shares`);
  },

  async grantShare(
    documentId: number,
    userEmail: string,
    permission: SharePermission,
  ): Promise<Share[]> {
    return request(`/api/documents/${documentId}/shares`, {
      method: "POST",
      body: { user_email: userEmail, permission },
    });
  },

  async updateShare(
    documentId: number,
    shareId: number,
    permission: SharePermission,
  ): Promise<Share[]> {
    return request(`/api/documents/${documentId}/shares/${shareId}`, {
      method: "PATCH",
      body: { permission },
    });
  },

  async revokeShare(documentId: number, shareId: number): Promise<Share[]> {
    return request(`/api/documents/${documentId}/shares/${shareId}`, {
      method: "DELETE",
    });
  },
};
