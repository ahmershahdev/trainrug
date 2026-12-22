import type { User, Workspace } from "../shared/domain";

export type Session = {
  csrf: string;
  user: User | null;
  workspace: Workspace | null;
  demoAvailable: boolean;
  captcha: { v3SiteKey: string; v2SiteKey: string } | null;
};
export type Snapshot = { user: User; workspace: Workspace };
let csrf = "";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    cache: path === "/exercises" && method === "GET" ? "no-cache" : "no-store",
    headers:
      method === "GET"
        ? undefined
        : { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
  const value = await response
    .json()
    .catch(() => ({ error: "The server returned an unexpected response." }));
  if (!response.ok)
    throw new ApiError(
      value.error || "Request failed. Try again.",
      response.status,
      value.code,
    );
  if (typeof value.csrf === "string") csrf = value.csrf;
  return value as T;
}
export async function getSession() {
  const result = await request<Session>("/session");
  csrf = result.csrf;
  return result;
}
