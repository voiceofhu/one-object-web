import { uploadPart } from "./upload-part"
import {
  type Device,
  deviceConcurrency,
  partScheduler,
  recordTransfer,
  rememberSingleRejection,
  singleBudget,
} from "./upload-scheduling"
import { ApiError, json, request } from "@/lib/http"

export type Upload = {
  id: string
  method?: "single" | "multipart"
  original_filename: string
  file_size: number
  part_size: number
  total_parts: number
  status: string
  storage_id: string
  expires_at: number
}
export type UploadState = {
  upload: Upload
  parts: { part_number: number; sha256: string; size: number; etag?: string }[]
}
export const listUploads = (signal?: AbortSignal) =>
  request<{ items: Upload[] }>("/api/uploads", { signal })
export const getUpload = (id: string, signal?: AbortSignal) =>
  request<UploadState>(`/api/uploads/${id}`, { signal })
export const abortUpload = (id: string) =>
  request<{ status: string }>(`/api/uploads/${id}/abort`, { method: "POST" })
export async function uploadFile(
  file: File,
  id: string | undefined,
  signal: AbortSignal,
  progress: (id: string, percent: number) => void,
  storageId?: string,
  stage?: (label: string) => void,
  instant?: () => void,
  prefix?: string,
  onTask?: (upload: Upload) => void,
) {
  if (!file.size) throw new Error("请选择非空文件")
  let state: UploadState
  if (id) {
    stage?.("读取上传任务")
    state = await getUpload(id, signal)
  } else {
    const policy = await request<UploadPolicy>("/api/uploads/policy", {
      signal,
    })
    const partSize = selectPartSize(file.size, policy)
    stage?.("校验文件")
    const hashes = await hashParts(file, partSize, signal, stage)
    stage?.("检查秒传并准备上传")
    signal.throwIfAborted()
    state = await request<UploadState>("/api/uploads", {
      ...json({
        storage_id: storageId,
        single: shouldUseSingleUpload(file.size, policy, partSize),
        prefix,
        part_size: partSize,
        hashes,
        original_filename: file.name,
        file_size: file.size,
        mime_type: file.type || "application/octet-stream",
      }),
      signal,
    })
  }
  let upload = state.upload
  if (id && upload.id !== id) throw new Error("上传任务不匹配")
  onTask?.(upload)
  if (!id && upload.status === "completed") {
    progress(upload.id, 100)
    instant?.()
    return upload.id
  }
  progress(upload.id, 0)
  checkUpload(file, upload)
  if (upload.method === "single") {
    if (id) {
      stage?.("校验文件")
      await verifyParts(file, state, signal)
    }
    if (upload.status === "completed") {
      progress(upload.id, 100)
      return upload.id
    }
    const started = performance.now()
    try {
      await retryUpload(() => {
        stage?.("正在上传")
        let lastPercent = -1
        return uploadPart(
          `/api/uploads/${upload.id}/content`,
          file,
          signal,
          (sent) => {
            const percent = Math.floor((sent / file.size) * 99)
            if (percent === lastPercent) return
            lastPercent = percent
            progress(upload.id, percent)
          },
          () => stage?.("等待云端确认"),
          610_000,
        )
      }, signal)
      recordTransfer(file.size, started)
      progress(upload.id, 100)
      return upload.id
    } catch (error) {
      signal.throwIfAborted()
      if (
        !(error instanceof ApiError) ||
        error.status !== 413 ||
        upload.total_parts <= 1
      )
        throw error
      rememberSingleRejection()
      stage?.("正在切换到分片上传")
      progress(upload.id, 0)
      signal.throwIfAborted()
      // Single-task parts are declarations, not confirmed cloud parts.
      state = await request<UploadState>(
        `/api/uploads/${upload.id}/multipart`,
        {
          method: "POST",
          signal,
        },
      )
      checkUpload(file, state.upload)
      if (
        state.upload.id !== upload.id ||
        state.upload.storage_id !== upload.storage_id ||
        state.upload.part_size !== upload.part_size ||
        (state.upload.method !== "multipart" &&
          state.upload.status !== "completed")
      )
        throw new Error("上传任务不匹配")
      upload = state.upload
      onTask?.(upload)
    }
  }
  // An empty ETag only describes the original bytes, not an uploaded part.
  if (upload.method === "multipart")
    state.parts = state.parts.filter((part) => part.etag !== "")
  if (state.parts.length) stage?.("校验已上传分片")
  const confirmed = await verifyParts(file, state, signal)
  if (upload.status === "completed") {
    progress(upload.id, 100)
    return upload.id
  }
  const previousBytes = state.parts.reduce((sum, part) => sum + part.size, 0)
  let doneBytes = previousBytes
  let doneParts = confirmed.size
  // Bytes handed to the network by in-flight parts; reset when a part is retried.
  const inflight = new Map<number, number>()
  let lastPercent = -1
  const report = () => {
    let sent = doneBytes
    for (const bytes of inflight.values()) sent += bytes
    const percent = Math.floor((Math.min(sent, file.size) / file.size) * 99)
    if (percent === lastPercent) return
    lastPercent = percent
    progress(upload.id, percent)
  }
  report()
  const pending: number[] = []
  for (let number = 1; number <= upload.total_parts; number++)
    if (!confirmed.has(number)) pending.push(number)
  // Parallel parts hide the per-part server→provider hop; one failure stops the rest.
  const failure = new AbortController()
  const partSignal = AbortSignal.any([signal, failure.signal])
  const scheduler = partScheduler(upload.part_size)
  const sendPart = async (number: number) => {
    const chunk = file.slice(
      (number - 1) * upload.part_size,
      Math.min(number * upload.part_size, file.size),
    )
    const attempt = async () => {
      inflight.set(number, 0)
      report()
      try {
        await uploadPart(
          `/api/uploads/${upload.id}/parts/${number}`,
          chunk,
          partSignal,
          (sent) => {
            inflight.set(number, sent)
            report()
          },
          () => {},
        )
        doneBytes += chunk.size
      } finally {
        inflight.delete(number)
        report()
      }
    }
    await retryUpload(() => scheduler.run(partSignal, attempt), partSignal)
    doneParts++
    stage?.(`传输分片 ${doneParts}/${upload.total_parts}`)
  }
  if (pending.length) stage?.(`传输分片 ${doneParts}/${upload.total_parts}`)
  const worker = async () => {
    while (pending.length) {
      partSignal.throwIfAborted()
      const number = pending.shift()!
      try {
        await sendPart(number)
      } catch (error) {
        failure.abort(error)
        throw error
      }
    }
  }
  const started = performance.now()
  const workers = Array.from(
    { length: Math.min(scheduler.concurrency, pending.length) },
    worker,
  )
  const results = await Promise.allSettled(workers)
  signal.throwIfAborted()
  const rejected = results.find((result) => result.status === "rejected")
  if (rejected) throw failure.signal.reason ?? rejected.reason
  stage?.("正在合并")
  await retryUpload(
    () =>
      request(`/api/uploads/${upload.id}/complete`, {
        method: "POST",
        signal,
      }),
    signal,
  )
  recordTransfer(doneBytes - previousBytes, started)
  progress(upload.id, 100)
  return upload.id
}

// Only retry idempotent PUTs and completion. Never replay creation automatically.
async function retryUpload<T>(
  operation: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted()
    try {
      return await operation()
    } catch (error) {
      signal.throwIfAborted()
      const retryable =
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError") ||
        (error instanceof ApiError &&
          (error.status === 408 || error.status === 429 || error.status >= 500))
      if (!retryable || attempt >= 2) throw error
      await new Promise<void>((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer)
          reject(signal.reason)
        }
        const timer = setTimeout(
          () => {
            signal.removeEventListener("abort", abort)
            resolve()
          },
          500 * 2 ** attempt + Math.random() * 250,
        )
        signal.addEventListener("abort", abort, { once: true })
      })
    }
  }
}

export type UploadPolicy = {
  multipart_threshold?: number
  max_single_file_size?: number
  min_part_size: number
  max_part_size: number
  default_part_size: number
  max_parts: number
  max_file_size: number
}

export function selectPartSize(
  fileSize: number,
  policy: UploadPolicy,
  device: Device = navigator,
) {
  if (fileSize > policy.max_file_size) throw new Error("文件超过上传大小上限")
  const mib = 1024 * 1024
  // Browser hints are approximate; missing hints retain the server default.
  const capacity = deviceConcurrency(device)
  let preferred = policy.default_part_size
  if (capacity === 1) preferred = 5 * mib
  else if (capacity === 2) preferred = 8 * mib
  const required = Math.ceil(fileSize / policy.max_parts)
  if (required > policy.max_part_size)
    throw new Error("文件需要的分片数超过上限")
  return Math.min(
    policy.max_part_size,
    Math.max(policy.min_part_size, preferred, required),
  )
}

function checkUpload(file: File, upload: Upload) {
  if (upload.original_filename !== file.name || upload.file_size !== file.size)
    throw new Error("请选择与上传任务名称、大小一致的原文件")
  if (upload.status !== "initiated" && upload.status !== "completed")
    throw new Error("上传任务已结束，请重新上传")
  if (
    !Number.isSafeInteger(upload.part_size) ||
    upload.part_size <= 0 ||
    upload.total_parts !== Math.ceil(file.size / upload.part_size)
  )
    throw new Error("上传分片信息无效")
}

async function verifyParts(
  file: File,
  state: UploadState,
  signal: AbortSignal,
) {
  const { upload, parts } = state
  const numbers = new Set<number>()
  for (const { part_number: number } of parts) {
    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > upload.total_parts ||
      numbers.has(number)
    )
      throw new Error("上传分片信息无效")
    numbers.add(number)
  }
  if (
    (upload.method === "single" || upload.status === "completed") &&
    numbers.size !== upload.total_parts
  )
    throw new Error("上传分片信息无效")
  await hashParts(file, upload.part_size, signal, undefined, state)
  return numbers
}

// Limit memory to one or two chunks. Each batch returns hashes in input order,
// even when a later read finishes first or resumed part numbers are sparse.
async function hashParts(
  file: File,
  partSize: number,
  signal: AbortSignal,
  stage?: (label: string) => void,
  previous?: UploadState,
) {
  const count = previous?.parts.length ?? Math.ceil(file.size / partSize)
  const width = deviceConcurrency() === 3 ? 2 : 1
  const hashes: string[] = []
  let lastPercent = -1
  signal.throwIfAborted()
  for (let index = 0; index < count; index += width) {
    const length = Math.min(width, count - index)
    const batch = Array.from({ length }, async (_, offset) => {
      const part = previous?.parts[index + offset]
      const number = part?.part_number ?? index + offset + 1
      const chunk = file.slice((number - 1) * partSize, number * partSize)
      const hash = await hashChunk(chunk)
      if (part && (chunk.size !== part.size || hash !== part.sha256))
        throw new Error(
          previous?.upload.method === "single"
            ? "文件内容与声明摘要不一致，请取消任务并重新上传"
            : "已上传分片与所选文件不一致，请取消任务并重新上传",
        )
      return hash
    })
    hashes.push(...(await Promise.all(batch)))
    signal.throwIfAborted()
    if (stage) {
      const end = Math.min(hashes.length * partSize, file.size)
      const percent = Math.floor((end / file.size) * 100)
      if (percent !== lastPercent) stage(`校验 ${percent}%`)
      lastPercent = percent
      signal.throwIfAborted()
    }
  }
  return hashes
}

async function hashChunk(chunk: Blob) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await chunk.arrayBuffer(),
  )
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
}

export function shouldUseSingleUpload(
  fileSize: number,
  policy?: UploadPolicy,
  partSize = policy?.default_part_size,
) {
  return (
    fileSize < (policy?.multipart_threshold ?? 100_000_000) &&
    fileSize <= (policy?.max_single_file_size ?? Infinity) &&
    (!policy || !partSize || fileSize <= singleBudget(partSize))
  )
}
