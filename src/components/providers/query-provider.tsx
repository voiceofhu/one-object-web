import type { PropsWithChildren } from "react"
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query"
import { ApiError } from "@/lib/http"
import { HttpError } from "@/lib/request"
import { authUserQuery } from "@/views/dashboard/account/api"
import { authPermissionsQuery } from "@/views/dashboard/account/permissions-api"

function isAccessDenial(error: unknown) {
  if (error instanceof ApiError || error instanceof HttpError) {
    return error.status === 401 || error.status === 403
  }
  return false
}

function refreshAfterDenial(error: unknown) {
  if (!isAccessDenial(error)) return
  void queryClient.invalidateQueries(
    { queryKey: authUserQuery.queryKey },
    { cancelRefetch: false },
  )
  void queryClient.invalidateQueries(
    { queryKey: authPermissionsQuery.queryKey },
    { cancelRefetch: false },
  )
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (
        query.queryKey[0] !== authUserQuery.queryKey[0] &&
        query.queryKey[0] !== authPermissionsQuery.queryKey[0]
      ) {
        refreshAfterDenial(error)
      }
    },
  }),
  mutationCache: new MutationCache({ onError: refreshAfterDenial }),
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: false,
    },
  },
})

export function QueryProvider({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}
