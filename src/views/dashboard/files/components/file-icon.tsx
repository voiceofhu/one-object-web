import { fileCategory } from "../directory"
import { useEffect, useRef, useState } from "react"
import {
  PackageIcon,
  FileArchiveIcon,
  FileAudioIcon,
  FileCodeIcon,
  FileIcon as GenericFileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileVideoIcon,
  PresentationIcon,
} from "lucide-react"

export function FileIcon({
  name,
  mimeType,
  href,
}: {
  name: string
  mimeType?: string
  href: string
}) {
  const container = useRef<HTMLSpanElement>(null)
  const [visibleHref, setVisibleHref] = useState<string>()
  const [failedHref, setFailedHref] = useState<string>()
  const extension = name.split(".").at(-1)?.toLowerCase() ?? ""
  const category = fileCategory(name, mimeType)
  const image = category === "image"
  useEffect(() => {
    const element = container.current
    if (!image || !element) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleHref(href)
          observer.disconnect()
        }
      },
      { rootMargin: "0px", threshold: 0 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [href, image])

  const Icon = {
    image: FileImageIcon,
    video: FileVideoIcon,
    audio: FileAudioIcon,
    archive: FileArchiveIcon,
    installer: PackageIcon,
    code: FileCodeIcon,
    document: /^(csv|tsv|xls|xlsx|ods|numbers)$/.test(extension)
      ? FileSpreadsheetIcon
      : /^(ppt|pptx|odp|key)$/.test(extension)
        ? PresentationIcon
        : FileTextIcon,
    other: GenericFileIcon,
  }[category]

  return (
    <span
      ref={container}
      className="relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded text-muted-foreground"
      aria-hidden="true"
    >
      <Icon className="size-4" />
      {image && visibleHref === href && failedHref !== href && (
        <img
          src={href}
          alt=""
          decoding="async"
          width={24}
          height={24}
          className="absolute inset-0 size-6 object-cover"
          onError={() => setFailedHref(href)}
        />
      )}
    </span>
  )
}
