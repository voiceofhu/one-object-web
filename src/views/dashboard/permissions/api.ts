import { rootRequest } from "@/lib/request"

export type IdentityPermission = {
  permission_id: string
  permission_name: string
  permission_code: string | null
  parent_id: string | null
  order_num: number
  path: string
  permission_type: "M" | "C" | "F"
  visible: boolean
  status: "active" | "disabled"
  icon: string
  description: string
  in_use?: boolean
}

export type IdentityPermissionInput = Omit<
  IdentityPermission,
  "permission_id" | "in_use"
>

export async function listPermissions() {
  return (
    await rootRequest<{ items: IdentityPermission[] }>(
      "/api/admin/permissions",
      { cache: "no-store" },
    )
  ).items
}

export async function createPermission(input: IdentityPermissionInput) {
  const created = await rootRequest<{ permission_id: string }>(
    "/api/admin/permissions",
    { method: "POST", body: JSON.stringify(input) },
  )
  return (await listPermissions()).find(
    (p) => p.permission_id === created.permission_id,
  )!
}

export async function updatePermission(
  id: string,
  input: IdentityPermissionInput,
) {
  await rootRequest(`/api/admin/permissions/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  })
  return (await listPermissions()).find((p) => p.permission_id === id)!
}

export async function deletePermission(id: string) {
  await rootRequest(`/api/admin/permissions/${id}`, { method: "DELETE" })
}

export async function updatePermissionStatus(
  id: string,
  status: IdentityPermission["status"],
) {
  await rootRequest(`/api/admin/permissions/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  })
}

export async function updatePermissionVisibility(id: string, visible: boolean) {
  await rootRequest(`/api/admin/permissions/${id}/visibility`, {
    method: "PATCH",
    body: JSON.stringify({ visible }),
  })
}

export async function reorderPermissions(
  parent_id: string | null,
  ids: string[],
) {
  await rootRequest("/api/admin/permissions/reorder", {
    method: "PUT",
    body: JSON.stringify({ parent_id, ids }),
  })
}
