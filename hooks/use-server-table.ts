"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { usePendingPhase } from "@/hooks/use-pending-phase"
import {
  clampServerPage,
  useServerTableState,
} from "@/hooks/use-server-table-state"
import { describeError } from "@/lib/api"
import { parsePageParam } from "@/lib/sort-url"

/** What a server-paged endpoint answers with, beside its rows. */
export type ServerTablePage = {
  /** Rows on all pages. */
  total: number
  /** The page it answered with (it may clamp the one asked for). */
  page: number
  pageSize: number
}

type Loaded<T> = {
  data: T
  /** The requests this data answers; none once `reload` made it old. */
  keys: readonly string[]
}

const requestKey = (key: string, page: number, pageSize: number) =>
  `${key}|${page}|${pageSize}`

/** An answer also stands for the page it was clamped to, so turning the URL
 *  to that page asks nothing again. */
function loadedAs<T extends ServerTablePage>(
  data: T,
  asked: string,
  key: string,
  pageSize: number
): Loaded<T> {
  const { page } = clampServerPage(data.total, data.page, data.pageSize)
  return {
    data,
    keys:
      page === data.page ? [asked, requestKey(key, page, pageSize)] : [asked],
  }
}

/**
 * The loading of a server-paged table (`ListTable`): the server's first page,
 * then one request per change of filters, sort, page or rows per page.
 *
 *   const table = useServerTable({
 *     tableKey: "jobs",
 *     key: `${params.q}|${params.status}|${params.sort}`,
 *     page: params.page,
 *     onPageChange: (page) => setParams({ page: String(page) }),
 *     initial, initialKey, urlPageSize,
 *     load: (paging, signal) => api.jobs({ ...filters, ...paging }, signal),
 *   })
 *   <ListTable rows={table.data.items} loading={table.loading}
 *     pager={<Pager {...table.pager} count={table.data.items.length} />}
 *     rowsPerPage={<PageSizeSelect {...table.rowsPerPage} />} />
 *
 * - The last good rows stay on screen while a request runs or after it failed.
 * - Only the newest request counts: a change aborts the one before it, and an
 *   answer that comes late is dropped, a retry's too.
 * - Going back to the filters the rows are for ends the request and its error;
 *   nothing is asked again.
 * - `error` stays until the next good answer, so the strip over the rows does
 *   not blink between two filters that both fail.
 * - A page past the end turns into the last one, in the URL as well.
 */
export function useServerTable<T extends ServerTablePage>({
  key,
  page,
  onPageChange,
  load,
  initial,
  initialKey,
  tableKey,
  urlPageSize,
  prefix,
}: {
  /** The filters and the sort, as one string: a new one is a new request. */
  key: string
  /** The page asked for, as the URL has it. */
  page: number | string
  /** Turns the page (`setParams({ page })`). */
  onPageChange: (page: number) => void
  /** One page from the backend. Pass the signal to `request()`. */
  load: (
    paging: { page: number; pageSize: number },
    signal: AbortSignal
  ) => Promise<T>
  /** The page the Server Component fetched. */
  initial: T
  /** What `initial` was fetched for: `${key}|${page}|${pageSize}`. Default: the first `key`, `page` and page size. */
  initialKey?: string
  /** Where rows per page are remembered, `urlPageSize` and `prefix`: see useServerTableState. */
  tableKey: string | null
  urlPageSize?: number
  prefix?: string
}) {
  const { pageSize, handlePageSizeChange } = useServerTableState({
    tableKey,
    initialPageSize: initial.pageSize,
    urlPageSize,
    prefix,
    onPageChange,
  })
  const askedPage = parsePageParam(page)
  const asked = requestKey(key, askedPage, pageSize)

  const [loaded, setLoaded] = useState<Loaded<T>>(() =>
    initialKey === undefined || initialKey === asked
      ? loadedAs(initial, asked, key, pageSize)
      : { data: initial, keys: [initialKey] }
  )
  // `asked`: the request that failed; none while the next one runs.
  const [failure, setFailure] = useState<{
    asked: string | null
    text: string
  } | null>(null)

  const upToDate = loaded.keys.includes(asked)
  if (upToDate && failure) setFailure(null)
  const { show: loading } = usePendingPhase(
    !upToDate && failure?.asked !== asked,
    { delayMs: 150, minVisibleMs: 300 }
  )

  const latest = useRef({ asked, key, askedPage, pageSize, load, upToDate })
  const turnPage = useRef(onPageChange)
  useEffect(() => {
    latest.current = { asked, key, askedPage, pageSize, load, upToDate }
    turnPage.current = onPageChange
  })

  const controller = useRef<AbortController | null>(null)
  const ask = useCallback(async (): Promise<T | null> => {
    controller.current?.abort()
    const { signal } = (controller.current = new AbortController())
    const { asked, key, askedPage, pageSize, load } = latest.current
    setFailure((last) => last && { ...last, asked: null })
    try {
      const data = await load({ page: askedPage, pageSize }, signal)
      if (signal.aborted) return null
      setLoaded(loadedAs(data, asked, key, pageSize))
      setFailure(null)
      return data
    } catch (error) {
      if (!signal.aborted) setFailure({ asked, text: describeError(error) })
      return null
    }
  }, [])

  useEffect(() => {
    if (!latest.current.upToDate) void ask()
    return () => controller.current?.abort()
  }, [asked, ask])

  /** Asks again for the page on screen (Retry, or after a write). Null when it
   *  failed or something newer took over. */
  const reload = useCallback(() => {
    // Rows that were right are old now: coming back to them asks again.
    if (latest.current.upToDate) setLoaded((last) => ({ ...last, keys: [] }))
    return ask()
  }, [ask])

  const { data } = loaded
  const paging = clampServerPage(data.total, data.page, data.pageSize)
  const outOfRange = upToDate && String(page) !== String(paging.page)
  useEffect(() => {
    if (outOfRange) turnPage.current(paging.page)
  }, [outOfRange, paging.page])

  return {
    data,
    /** Why the newest request failed, as a sentence; null once one lands. */
    error: failure?.text ?? null,
    /** For `ListTable loading` and `ErrorState retrying`: past 150ms, then for 300ms at least. */
    loading,
    reload,
    pageSize,
    /** For `<PageSizeSelect>`. */
    rowsPerPage: { value: pageSize, onChange: handlePageSizeChange },
    /** For `<Pager>`; `count` is the rows on this page. */
    pager: {
      ...paging,
      total: data.total,
      pageSize: data.pageSize,
      steady: true,
      loading,
      onPrev: () => onPageChange(Math.max(1, paging.page - 1)),
      onNext: () =>
        onPageChange(Math.min(paging.totalPages, paging.page + 1)),
      onPageChange,
    },
  }
}
