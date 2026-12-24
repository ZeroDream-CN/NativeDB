const API_BASE =
  import.meta.env.VITE_API_BASE ||
  document.querySelector('meta[name="api-base"]')?.getAttribute('content') ||
  window.location.origin

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined)
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }
  const res = await fetch(apiUrl(path), {
    ...options,
    headers
  })
  let data = {} as T
  try {
    data = (await res.json()) as T
  } catch {
    // non-json response
  }
  return { ok: res.ok, status: res.status, data }
}
