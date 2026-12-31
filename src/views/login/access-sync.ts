import type { QueryClient } from "@tanstack/react-query"
import { authUserQuery } from "@/views/dashboard/account/api"
import { authPermissionsQuery } from "@/views/dashboard/account/permissions-api"

const changeKey = "one-object:access-changed-at"
const affectedQueries = new Set<string>([
  authUserQuery.queryKey[0],
  authPermissionsQuery.queryKey[0],
  "object-admin",
  "rbac",
  "users",
  "roles",
  "permissions",
  "options",
])

function invalidateAccess(client: QueryClient) {
  return client.invalidateQueries({
    predicate: ({ queryKey }) => affectedQueries.has(String(queryKey[0])),
  })
}

export function accessChanged(client: QueryClient) {
  try {
    window.localStorage.setItem(changeKey, String(Date.now()))
  } catch {
    // Refresh on focus and while the dashboard is visible also cover blocked storage.
  }
  return invalidateAccess(client)
}

export function watchAccessChanges(client: QueryClient) {
  function onChange(event: StorageEvent) {
    if (event.key === changeKey) void invalidateAccess(client)
  }
  window.addEventListener("storage", onChange)
  return () => window.removeEventListener("storage", onChange)
}
