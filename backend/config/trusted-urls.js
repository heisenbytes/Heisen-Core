// backend/config/trusted-urls.js

const TRUSTED_PROTOCOLS = new Set(["http:", "https:"]);

function parseTrustedFrontendOrigin() {
  const raw = process.env.FRONTEND_URL;

  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error("FRONTEND_URL must be set to the public frontend origin");
  }

  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("FRONTEND_URL must be a valid absolute URL");
  }

  if (!TRUSTED_PROTOCOLS.has(url.protocol)) {
    throw new Error("FRONTEND_URL must use http or https");
  }

  if (url.username || url.password) {
    throw new Error("FRONTEND_URL must not include credentials");
  }

  if (url.search || url.hash) {
    throw new Error("FRONTEND_URL must not include query parameters or a fragment");
  }

  if (url.pathname !== "/" && url.pathname !== "") {
    throw new Error("FRONTEND_URL must be the frontend origin or root path");
  }

  return url.origin;
}

export function getTrustedFrontendOrigin() {
  return parseTrustedFrontendOrigin();
}

export function buildPasswordResetUrl({ token, userId }, origin = getTrustedFrontendOrigin()) {
  const url = new URL("/reset-password", origin);
  url.searchParams.set("token", token);
  url.searchParams.set("id", String(userId));
  return url.toString();
}

export function buildEmailChangeConfirmUrl(token, origin = getTrustedFrontendOrigin()) {
  const url = new URL("/api/v1/user/email/confirm/", origin);
  url.pathname = `${url.pathname.slice(0, -1)}${encodeURIComponent(token)}`;
  return url.toString();
}

export function buildFrontendLoginUrl(reason, origin = getTrustedFrontendOrigin()) {
  const url = new URL("/login", origin);
  url.searchParams.set("reason", reason);
  return url.toString();
}