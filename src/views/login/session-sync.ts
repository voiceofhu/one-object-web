const GUARD_KEY = "one:oidc-redirect-at"
const RETURN_KEY = "one:oidc-return-to"
const GUARD_MS = 15_000

// A blocked or full tab store must stop automatic redirects without
// preventing the user from starting a login manually.
export function recentlyRedirected() {
  try {
    const value = sessionStorage.getItem(GUARD_KEY)
    if (value === null) sessionStorage.setItem(GUARD_KEY, "0")
    return Date.now() - Number(value) < GUARD_MS
  } catch {
    return true
  }
}

export function rememberLogin(target?: string) {
  try {
    sessionStorage.setItem(GUARD_KEY, String(Date.now()))
    if (target) sessionStorage.setItem(RETURN_KEY, target)
  } catch {
    // Login can still continue with a cookie and the default destination.
  }
}

export function rememberedTarget() {
  try {
    return sessionStorage.getItem(RETURN_KEY)
  } catch {
    return null
  }
}

export function sessionEstablished() {
  try {
    // A final refetch on the departing page must not consume the new login.
    if (Number(sessionStorage.getItem(GUARD_KEY)) > performance.timeOrigin)
      return
    if (returnedFromLogin()) announceSession()
    sessionStorage.removeItem(GUARD_KEY)
    sessionStorage.removeItem(RETURN_KEY)
  } catch {
    // The signed-in document does not require web storage.
  }
}

// A notification carries no identity or credentials. The server stays the
// authority: a different login discards this document and all of its caches.
const CHANGE_KEY = "one:session-changed-at"
const entryPath = typeof window === "undefined" ? "" : window.location.pathname

function readChange() {
  try {
    return window.localStorage.getItem(CHANGE_KEY)
  } catch {
    return null
  }
}

let observed = typeof window === "undefined" ? null : readChange()
let stale = false
let reloading = false

// The login guard survives redirects in this tab. Only a fresh document on
// the callback's destination may announce a successful /me response.
function returnedFromLogin() {
  if (entryPath !== "/") return false
  try {
    const started = Number(sessionStorage.getItem(GUARD_KEY))
    if (!started || started > performance.timeOrigin) return false
    const navigation = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined
    return (
      performance.timeOrigin - started < 600_000 &&
      (!navigation || navigation.type === "navigate")
    )
  } catch {
    return false
  }
}

function announceSession() {
  if (stale) return
  try {
    const previous = Number(readChange()) || 0
    const stamp = String(Math.max(Date.now(), previous + 1))
    window.localStorage.setItem(CHANGE_KEY, stamp)
    observed = stamp
  } catch {
    // Storage may be unavailable. This must not break the new session.
  }
}

export function watchSessionChanges() {
  function reconcile() {
    if (reloading) return
    if (!stale) {
      const current = readChange()
      if (!current || current === observed) return
      stale = true
      // Block stale controls now, but defer a hidden tab's reload.
      document.documentElement.inert = true
      document.documentElement.style.display = "none"
    }
    if (document.visibilityState === "hidden") return
    reloading = true
    window.location.reload()
  }
  function changed(event: StorageEvent) {
    if (event.key === CHANGE_KEY) reconcile()
  }
  function shown(event: PageTransitionEvent) {
    if (event.persisted) reconcile()
  }
  window.addEventListener("storage", changed)
  window.addEventListener("pageshow", shown)
  document.addEventListener("visibilitychange", reconcile)
  reconcile()
  return () => {
    window.removeEventListener("storage", changed)
    window.removeEventListener("pageshow", shown)
    document.removeEventListener("visibilitychange", reconcile)
  }
}
