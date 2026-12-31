import {
  KeyRoundIcon,
  MoreHorizontalIcon,
  PencilIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function RoleRowActions({
  locale,
  canSetPermissions,
  canEdit,
  canSetDefault = false,
  canDelete,
  onPermissions,
  onEdit,
  onSetDefault,
  onDelete,
}: {
  locale: "zh-CN" | "en-US"
  canSetPermissions: boolean
  canEdit: boolean
  canSetDefault?: boolean
  canDelete: boolean
  onPermissions: () => void
  onEdit: () => void
  onSetDefault?: () => void
  onDelete: () => void
}) {
  if (!canSetPermissions && !canEdit && !canSetDefault && !canDelete)
    return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7">
          <MoreHorizontalIcon />
          <span className="sr-only">
            {locale === "zh-CN" ? "角色操作" : "Role actions"}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuGroup>
          {canSetPermissions ? (
            <DropdownMenuItem onSelect={onPermissions}>
              <KeyRoundIcon />
              {locale === "zh-CN" ? "配置权限" : "Permissions"}
            </DropdownMenuItem>
          ) : null}
          {canEdit ? (
            <DropdownMenuItem onSelect={onEdit}>
              <PencilIcon />
              {locale === "zh-CN" ? "编辑" : "Edit"}
            </DropdownMenuItem>
          ) : null}
          {canSetDefault && onSetDefault ? (
            <DropdownMenuItem onSelect={onSetDefault}>
              <StarIcon />
              {locale === "zh-CN" ? "设为默认角色" : "Set as default"}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        {canDelete && (canSetPermissions || canEdit || canSetDefault) ? (
          <DropdownMenuSeparator />
        ) : null}
        {canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon />
            {locale === "zh-CN" ? "删除" : "Delete"}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
