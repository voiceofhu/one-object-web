import { rootRequest } from "@/lib/request"

export type User = {
  user_id: string
  oidc_sub: string
  display_name: string
  avatar_url: string | null
  email: string | null
  status: "active" | "disabled" | "deleted"
  role_ids: string[]
  within_role_scope?: boolean
  created_at: string
}

export type RoleOption = {
  role_id: string
  role_name: string
  role_key: string
  is_default: boolean
}

type UserPage = { items: User[]; total: number; limit: number }

export function listUsers(offset: number) {
  return rootRequest<UserPage>(`/api/admin/users?offset=${offset}`)
}

export async function listUserRoleOptions() {
  return (
    await rootRequest<{ items: RoleOption[] }>(
      "/api/admin/users/role-options",
      {
        cache: "no-store",
      },
    )
  ).items
}

export function createUser(
  oidcSub: string,
  displayName: string,
  roleIds?: string[],
) {
  return rootRequest("/api/admin/users", {
    method: "POST",
    body: JSON.stringify({
      oidc_sub: oidcSub,
      display_name: displayName,
      ...(roleIds && roleIds.length > 0 ? { role_ids: roleIds } : {}),
    }),
  })
}

export function updateUser(
  user: { user_id: string; display_name: string },
  status?: "active" | "disabled",
) {
  return rootRequest(`/api/admin/users/${user.user_id}`, {
    method: "PUT",
    body: JSON.stringify({
      display_name: user.display_name,
      ...(status ? { status } : {}),
    }),
  })
}

export function updateUserStatus(id: string, status: "active" | "disabled") {
  return rootRequest(`/api/admin/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  })
}

export function deleteUser(id: string) {
  return rootRequest(`/api/admin/users/${id}`, { method: "DELETE" })
}
export async function getUserRoles(id: string) {
  return rootRequest<{ user_id: string; role_ids: string[] }>(
    `/api/admin/users/${id}/roles`,
  )
}

export async function assignUserRoles(id: string, ids: string[]) {
  await rootRequest(`/api/admin/users/${id}/roles`, {
    method: "PUT",
    body: JSON.stringify({ ids }),
  })
}
