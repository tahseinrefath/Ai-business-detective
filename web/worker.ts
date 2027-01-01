/**
 * Cloudflare Worker entrypoint for AI Business Detective.
 *
 * - Proxies `/api/*` and `/avatar/*` same-origin to the FastAPI backend (`env.BACKEND_URL`),
 *   preserving session cookies, CSRF headers, client IP forwarding, and 50 MB uploads.
 * - Serves all other paths from Next.js static export assets (`env.ASSETS`).
 */

interface AssetsBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsBinding;
  BACKEND_URL?: string;
}

function isProxyPath(pathname: string): boolean {
  return (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/avatar" ||
    pathname.startsWith("/avatar/")
  );
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (!isProxyPath(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    const backendBase = (env.BACKEND_URL || "").trim().replace(/\/+$/, "");
    if (!backendBase) {
      return Response.json(
        { error: "BACKEND_URL is not configured on Cloudflare Worker." },
        { status: 502 }
      );
    }

    let upstreamUrl: URL;
    try {
      upstreamUrl = new URL(`${url.pathname}${url.search}`, backendBase);
    } catch {
      return Response.json(
        { error: "Invalid BACKEND_URL configuration on Cloudflare Worker." },
        { status: 502 }
      );
    }

    const headers = new Headers(request.headers);
    headers.delete("host");

    const clientIp = request.headers.get("cf-connecting-ip");
    if (clientIp) {
      headers.set("x-forwarded-for", clientIp);
    }
    headers.set("x-forwarded-host", url.host);
    headers.set("x-forwarded-proto", url.protocol.replace(":", ""));

    const hasBody = request.method !== "GET" && request.method !== "HEAD";

    try {
      const upstreamResponse = await fetch(upstreamUrl.toString(), {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: "manual",
      });

      const responseHeaders = new Headers(upstreamResponse.headers);
      // Do not allow edge caching on authenticated API/avatar proxy responses
      if (!responseHeaders.has("cache-control")) {
        responseHeaders.set("cache-control", "no-store");
      }

      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    } catch {
      return Response.json(
        { error: "Could not reach backend API service." },
        { status: 502 }
      );
    }
  },
};

export default worker;
