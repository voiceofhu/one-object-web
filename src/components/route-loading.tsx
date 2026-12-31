import { Spin } from "@/components/ui/spin"

export function RouteLoading() {
  return (
    <main className="fixed inset-0 z-50 flex min-h-svh items-center justify-center bg-muted px-6 py-8 text-foreground">
      <Spin size="lg" />
    </main>
  )
}
