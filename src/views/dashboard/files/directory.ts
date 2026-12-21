import { listStorageObjects, type StorageObjectEntry } from "./api"
import { isImageFile } from "./links"

export const categories = {
  all: "全部类型",
  image: "图片",
  video: "视频",
  audio: "音频",
  document: "文档",
  archive: "压缩包",
  installer: "安装包",
  code: "代码",
  other: "其他",
} as const

export type Category = keyof typeof categories
export type UploadOrder = "desc" | "asc"

export function readCategory(value: string | null): Category {
  return value && Object.hasOwn(categories, value) ? (value as Category) : "all"
}

export function fileCategory(
  name: string,
  mimeType?: string,
): Exclude<Category, "all"> {
  const mime = mimeType?.split(";")[0].trim().toLowerCase() ?? ""
  const ext = name.includes(".")
    ? name.slice(name.lastIndexOf(".") + 1).toLowerCase()
    : ""
  if (isImageFile(name, mime)) return "image"
  if (
    mime.startsWith("video/") ||
    /^(mp4|mov|avi|mkv|webm|m4v|mpg|mpeg|wmv|flv|3gp)$/.test(ext)
  )
    return "video"
  if (
    mime.startsWith("audio/") ||
    /^(mp3|wav|ogg|flac|aac|m4a|opus|wma|aiff)$/.test(ext)
  )
    return "audio"
  if (
    /^(exe|msi|msix|dmg|pkg|apk|ipa|aab|deb|rpm|appimage)$/.test(ext) ||
    /^application\/(x-msdownload|vnd\.android\.package-archive|x-apple-diskimage)$/.test(
      mime,
    )
  )
    return "installer"
  if (
    /^(zip|rar|7z|tar|gz|tgz|bz2|xz|zst|lz4|cab)$/.test(ext) ||
    /^application\/(zip|gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar)$/.test(
      mime,
    )
  )
    return "archive"
  if (
    /^(js|jsx|mjs|cjs|ts|tsx|json|html|css|xml|yaml|yml|py|rs|go|java|sh|sql|php|vue|c|cpp|h|cs|rb|swift|kt|toml|scss)$/.test(
      ext,
    ) ||
    /^(application\/(json|xml|javascript)|text\/(html|css|javascript|xml))$/.test(
      mime,
    )
  )
    return "code"
  if (
    /^(pdf|doc|docx|txt|md|rtf|odt|csv|tsv|xls|xlsx|ods|ppt|pptx|odp|epub|pages|numbers|key)$/.test(
      ext,
    ) ||
    /^(text\/|application\/(pdf|msword|rtf|vnd\.(ms-|openxmlformats-|oasis\.)))/.test(
      mime,
    )
  )
    return "document"
  return "other"
}

export type DirectoryEntry = StorageObjectEntry & {
  category: Exclude<Category, "all"> | "folder"
  uploadTime: number | null
}

function directoryEntry(item: StorageObjectEntry): DirectoryEntry {
  const time =
    item.uploaded_at != null
      ? item.uploaded_at * 1000
      : Date.parse(item.modified_at ?? "")
  return {
    ...item,
    category:
      item.kind === "folder"
        ? "folder"
        : fileCategory(item.name, item.mime_type),
    uploadTime: Number.isFinite(time) ? time : null,
  }
}

// Cloud cursor pages are ordered by key. Collect metadata once per prefix so
// changing date order, category or display page does not repeat the cloud scan.
export async function readDirectory(
  storageId: string,
  prefix: string,
  recursive: boolean,
  focusedKey: string,
  signal: AbortSignal,
) {
  const items = new Map<string, DirectoryEntry>()
  const cursors = new Set<string>()
  let cursor: string | undefined
  for (;;) {
    signal.throwIfAborted()
    const page = await listStorageObjects(
      storageId,
      focusedKey || prefix,
      cursor,
      signal,
      !!focusedKey || recursive,
      true,
    )
    for (const item of page.items) {
      if (focusedKey && item.key !== focusedKey) continue
      items.set(item.key, directoryEntry(item))
    }
    if (!page.has_more || (focusedKey && items.has(focusedKey))) break
    if (!page.next_cursor || cursors.has(page.next_cursor))
      throw new Error("云端未返回有效分页游标")
    cursors.add(page.next_cursor)
    cursor = page.next_cursor
  }
  return Array.from(items.values())
}

export function sortDirectory(items: DirectoryEntry[], order: UploadOrder) {
  const direction = order === "desc" ? -1 : 1
  return [...items].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1
    if (a.uploadTime === null && b.uploadTime !== null) return 1
    if (a.uploadTime !== null && b.uploadTime === null) return -1
    return (
      ((a.uploadTime ?? 0) - (b.uploadTime ?? 0)) * direction ||
      a.key.localeCompare(b.key)
    )
  })
}
