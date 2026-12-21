import { useObjectTranslation } from "@/local/object"
import { useEffect, useRef, useState } from "react"
import {
  CopyIcon,
  LinkIcon,
  DownloadIcon,
  MoreHorizontalIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function FileActions({
  name,
  objectKey,
  href,
  onDelete,
  pending = false,
}: {
  name: string
  objectKey?: string
  href: string
  onDelete?: () => void
  pending?: boolean
}) {
  const tx = useObjectTranslation()

  const copy = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(tx(message))
    } catch {
      toast.error(tx("复制失败，请检查剪贴板权限"))
    }
  }

  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelClose = () => clearTimeout(timer.current)
  const closeSoon = () => {
    cancelClose()
    timer.current = setTimeout(() => setOpen(false), 180)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tx("{0} 更多操作", { 0: name })}
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return
            cancelClose()
            setOpen(true)
          }}
          onPointerLeave={closeSoon}
        >
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-44"
        onPointerEnter={cancelClose}
        onPointerLeave={closeSoon}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() =>
              void copy(
                new URL(href, window.location.origin).href,
                "下载链接已复制，访问时需要登录并拥有读取权限",
              )
            }
          >
            <LinkIcon />
            {tx("复制下载链接")}
          </DropdownMenuItem>
          {objectKey && (
            <DropdownMenuItem
              onSelect={() => void copy(objectKey, "对象路径已复制")}
            >
              <CopyIcon />
              {tx("复制对象路径")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <a href={href}>
              <DownloadIcon />
              {tx("下载")}
            </a>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={pending}
              onSelect={onDelete}
            >
              <Trash2Icon />
              {tx("删除")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
