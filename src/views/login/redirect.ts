import { rememberLogin, rememberedTarget } from "./session-sync"
export { recentlyRedirected, sessionEstablished } from "./session-sync"

// One User (OIDC) entry: no start page. Unauthenticated visits go straight to
// One User's login; a short-lived guard stops callback/401 redirect loops.
const START_PATH = "/api/auth/oidc/start"

const isDashboardPath = (path: string | null | undefined): path is string =>
  !!path && (path === "/dashboard" || path.startsWith("/dashboard/"))

export function startLogin(
  returnTo?: string,
  selectAccount = new URLSearchParams(window.location.search).get("prompt") ===
    "select_account",
) {
  rememberLogin(isDashboardPath(returnTo) ? returnTo : undefined)
  window.location.replace(
    selectAccount ? `${START_PATH}?prompt=select_account` : START_PATH,
  )
}

export function pendingReturnTo() {
  const path = rememberedTarget()
  return isDashboardPath(path) ? path : "/dashboard"
}
