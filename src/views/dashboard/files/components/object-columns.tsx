import type { ColumnDef } from "@tanstack/react-table"
import { categories, type DirectoryEntry, type UploadOrder } from "../directory"
import { Checkbox } from "@/components/ui/checkbox"
import { TextLink } from "@/components/text-link"
import { ArrowDownIcon, ArrowUpIcon, FolderIcon } from "lucide-react"
import { NameTooltip } from "./name-tooltip"
import { FileIcon } from "./file-icon"
import { FileActions } from "./file-actions"
import { objectDownloadHref } from "../links"
import { bytes, dateTime } from "@/lib/format"
import { formatModifiedTime } from "../format"
import type { Locale } from "@/local"
import type { useObjectTranslation } from "@/local/object"
const objectHref = (item: DirectoryEntry) =>
  objectDownloadHref(item.storage_id, item.key)
export function objectColumns({
  tx,
  canDelete,
  selectedKeys,
  fileKeys,
  pending,
  onSelect,
  onDelete,
  order,
  onToggleOrder,
  view,
  onOpenFolder,
  onPreview,
  now,
  locale,
}: {
  tx: ReturnType<typeof useObjectTranslation>
  canDelete: boolean
  selectedKeys: string[]
  fileKeys: string[]
  pending: boolean
  onSelect: (keys: string[]) => void
  onDelete: (key: string) => void
  order: UploadOrder
  onToggleOrder: () => void
  view: "files" | "folders"
  onOpenFolder: (key: string) => void
  onPreview: (item: DirectoryEntry, trigger: HTMLAnchorElement) => void
  now: Date
  locale: Locale
}): ColumnDef<DirectoryEntry>[] {
  return [
    ...(canDelete
      ? [
          {
            id: "selection",
            header: () => (
              <Checkbox
                aria-label={tx("全选当前页文件")}
                disabled={!fileKeys.length || pending}
                checked={
                  selectedKeys.length > 0 &&
                  selectedKeys.length === fileKeys.length
                    ? true
                    : selectedKeys.length
                      ? "indeterminate"
                      : false
                }
                onCheckedChange={(checked) =>
                  onSelect(checked === true ? fileKeys : [])
                }
              />
            ),
            cell: ({ row }) =>
              row.original.kind === "file" ? (
                <Checkbox
                  aria-label={tx("选择 {0}", { 0: row.original.key })}
                  disabled={pending}
                  checked={selectedKeys.includes(row.original.key)}
                  onCheckedChange={(checked) =>
                    onSelect(
                      checked === true
                        ? [...selectedKeys, row.original.key]
                        : selectedKeys.filter(
                            (key) => key !== row.original.key,
                          ),
                    )
                  }
                />
              ) : null,
          } satisfies ColumnDef<DirectoryEntry>,
        ]
      : []),
    {
      id: "name",
      header: tx("对象"),
      cell: ({ row }) => {
        const item = row.original
        const folder = item.kind === "folder"
        const image = item.category === "image"
        const prefix =
          view === "files"
            ? item.key.slice(0, item.key.lastIndexOf("/") + 1)
            : ""
        const extension = item.name.match(/\.[a-z0-9]{1,12}$/i)?.[0] ?? ""
        return (
          <div className="flex min-w-0 items-center gap-2">
            {folder ? (
              <FolderIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
            ) : (
              <FileIcon
                name={item.name}
                mimeType={item.mime_type}
                href={objectHref(item)}
              />
            )}
            {folder ? (
              <button
                type="button"
                className="min-h-7 min-w-0 text-left text-primary hover:underline"
                onClick={() => onOpenFolder(item.key)}
              >
                <NameTooltip
                  name={item.key}
                  label={`${item.name}/`}
                  focusable={false}
                />
              </button>
            ) : (
              <TextLink
                href={objectHref(item)}
                target={image ? undefined : "_blank"}
                rel={image ? undefined : "noopener noreferrer"}
                aria-haspopup={image ? "dialog" : undefined}
                onClick={(event) => {
                  if (image) {
                    event.preventDefault()
                    onPreview(item, event.currentTarget)
                  }
                }}
                tooltip={item.key}
              >
                <span className="flex min-w-0">
                  {prefix && (
                    <span className="min-w-0 truncate text-muted-foreground">
                      {prefix}
                    </span>
                  )}
                  <span className="flex min-w-0 max-w-full shrink-0">
                    <span className="truncate">
                      {item.name.slice(0, item.name.length - extension.length)}
                    </span>
                    {extension && <span className="shrink-0">{extension}</span>}
                  </span>
                </span>
              </TextLink>
            )}
          </div>
        )
      },
    },
    {
      id: "kind",
      header: tx("类型"),
      cell: ({ row }) => {
        const category = row.original.category
        return tx(category === "folder" ? "文件夹" : categories[category])
      },
    },
    {
      id: "size",
      header: tx("大小"),
      cell: ({ row }) =>
        row.original.size == null ? "—" : bytes(row.original.size),
    },
    {
      id: "uploaded",
      header: () => (
        <button
          type="button"
          className="inline-flex min-h-7 items-center gap-1 hover:text-foreground"
          onClick={onToggleOrder}
          title={tx(
            order === "desc" ? "按上传时间升序排列" : "按上传时间倒序排列",
          )}
        >
          {tx("上传时间")}
          {order === "desc" ? (
            <ArrowDownIcon className="size-3.5" />
          ) : (
            <ArrowUpIcon className="size-3.5" />
          )}
        </button>
      ),
      cell: ({ row }) => {
        const { uploadTime, uploaded_at } = row.original
        if (uploadTime === null) return "—"
        const date = new Date(uploadTime)
        const source = tx(uploaded_at == null ? "云端修改时间" : "上传时间")
        return (
          <time
            dateTime={date.toISOString()}
            title={`${source} · ${dateTime(date)}`}
          >
            {formatModifiedTime(date.toISOString(), now, locale)}
          </time>
        )
      },
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{tx("操作")}</span>,
      cell: ({ row }) =>
        row.original.kind === "file" ? (
          <FileActions
            name={row.original.key}
            objectKey={row.original.key}
            href={objectHref(row.original)}
            pending={pending}
            onDelete={canDelete ? () => onDelete(row.original.key) : undefined}
          />
        ) : null,
    },
  ]
}
