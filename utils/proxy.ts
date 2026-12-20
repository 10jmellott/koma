let warnedMissingProxy = false

export function getProxyBaseUrl(): string {
  try {
    const config = useRuntimeConfig()
    const raw = (config.public.proxyBaseUrl as string | undefined) || ''
    return raw.trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export function transformForProxy(url: string, explicitBaseUrl?: string): string {
  if (!url) return ''
  // Already proxied or local blob/data URL
  if (url.startsWith('blob:') || url.startsWith('data:')) return url

  const base = (explicitBaseUrl ?? getProxyBaseUrl()).trim().replace(/\/+$/, '')
  if (!base) {
    if (!warnedMissingProxy && import.meta.client) {
      warnedMissingProxy = true
      console.warn('[Koma] PROXY_BASE_URL is not configured; falling back to direct request URL.')
    }
    return url
  }

  if (url.startsWith(`${base}?url=`)) return url
  return `${base}?url=${encodeURIComponent(url)}`
}

export default function fetchWithProxy(url: string, options?: RequestInit): Promise<Response> {
  const proxyUrl = transformForProxy(url)
  return fetch(proxyUrl, options)
}
