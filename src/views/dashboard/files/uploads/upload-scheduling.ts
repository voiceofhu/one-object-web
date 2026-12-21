import { ApiError } from "@/lib/http"

const SAMPLE_LIFETIME = 5 * 60_000
const SINGLE_TARGET_MS = 15_000
let sample: { bytesPerMs: number; at: number } | undefined
let rejectedUntil = 0

// Only count newly confirmed bytes over the whole transfer, including retries.
// Concurrent parts share one uplink and must not be timed independently.
export function recordTransfer(bytes: number, started: number) {
  const at = performance.now()
  const elapsed = at - started
  if (bytes < 1024 * 1024 || elapsed < 250) return
  sample = { bytesPerMs: bytes / elapsed, at }
}

function recentRate() {
  if (sample && performance.now() - sample.at < SAMPLE_LIFETIME)
    return sample.bytesPerMs
}

export function rememberSingleRejection() {
  rejectedUntil = performance.now() + SAMPLE_LIFETIME
}

export function singleBudget(partSize: number) {
  if (performance.now() < rejectedUntil) return partSize
  const rate = recentRate()
  return rate ? Math.max(partSize, rate * SINGLE_TARGET_MS) : 2 * partSize
}

export type Device = { deviceMemory?: number; hardwareConcurrency?: number }

export function deviceConcurrency(device: Device = navigator) {
  const capacity = Math.min(
    device.deviceMemory || Infinity,
    device.hardwareConcurrency || Infinity,
  )
  return capacity <= 2 ? 1 : capacity <= 4 ? 2 : 3
}

export function partScheduler(partSize: number) {
  const rate = recentRate()
  // Leave time for the provider hop within the server's 150s request timeout.
  const network = rate ? Math.max(1, Math.floor((rate * 60_000) / partSize)) : 3
  const concurrency = Math.min(deviceConcurrency(), network)
  let limit = concurrency
  let active = 0
  const waiting: Array<() => void> = []

  // Acquire a slot for each attempt, including retries. Reducing the limit lets
  // in-flight parts finish without dropping the numbers owned by other workers.
  async function run(signal: AbortSignal, operation: () => Promise<unknown>) {
    while (active >= limit) {
      await new Promise<void>((resolve) => waiting.push(resolve))
    }
    active++
    try {
      signal.throwIfAborted()
      await operation()
    } catch (error) {
      if (error instanceof ApiError && error.status === 429)
        limit = Math.max(1, limit - 1)
      if (
        (error instanceof ApiError && [408, 504].includes(error.status)) ||
        (error instanceof DOMException && error.name === "TimeoutError")
      )
        limit = 1
      throw error
    } finally {
      active--
      if (active < limit) waiting.shift()?.()
    }
  }
  return { concurrency, run }
}
