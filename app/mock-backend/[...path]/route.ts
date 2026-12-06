import { NextResponse, type NextRequest } from "next/server"

import {
  bulkActionItems,
  createItem,
  createRule,
  deleteRule,
  getItem,
  getOverview,
  getSettings,
  listActivity,
  listItems,
  listNotifications,
  listRules,
  markNotificationsRead,
  transitionItem,
  triggerRuntimeAction,
  updateItem,
  updateRule,
  updateSettings,
  type ValidationIssue,
} from "@/app/demo/_lib/store"
import { AUTH_USERNAME_HEADER_RE, DEFAULT_OPERATOR_NAME } from "@/lib/panel-meta"

function actorFromRequest(request: NextRequest): string {
  for (const [key, value] of request.headers.entries()) {
    if (AUTH_USERNAME_HEADER_RE.test(key)) {
      const trimmed = value.trim()
      if (trimmed) return trimmed
    }
  }
  return DEFAULT_OPERATOR_NAME
}

const ENABLED =
  process.env.NODE_ENV !== "production" || process.env.SHOWCASE_MOCK === "1"

function validationResponse(issues: ValidationIssue[]) {
  return NextResponse.json(
    {
      detail: issues.map((issue) => ({
        loc: ["body", issue.field],
        msg: issue.message,
      })),
    },
    { status: 422 }
  )
}

async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  try {
    const parsed: unknown = await request.json()
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

async function handle(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  if (!ENABLED) {
    return NextResponse.json({ detail: "Not found" }, { status: 404 })
  }

  const { path } = await context.params
  const method = request.method.toUpperCase()
  const [resource, id, sub] = path

  if (resource === "overview" && method === "GET") {
    return NextResponse.json(getOverview())
  }

  if (resource === "runtime" && method === "POST") {
    const body = await readJson(request)
    const action = body.action
    if (action !== "toggle-maintenance" && action !== "health-check") {
      return NextResponse.json(
        { detail: "Unsupported runtime action." },
        { status: 400 }
      )
    }
    return NextResponse.json(
      triggerRuntimeAction(action, actorFromRequest(request))
    )
  }

  if (resource === "notifications") {
    if (method === "GET" && !id) {
      return NextResponse.json(listNotifications())
    }
    if (method === "POST" && id === "read") {
      const body = await readJson(request)
      const targetId = typeof body.id === "string" ? body.id : undefined
      const read = typeof body.read === "boolean" ? body.read : true
      return NextResponse.json(markNotificationsRead(targetId, read))
    }
  }

  if (resource === "settings") {
    if (method === "GET") return NextResponse.json(getSettings())
    if (method === "PATCH" || method === "PUT") {
      const body = await readJson(request)
      const result = updateSettings(body)
      if (!result.ok) return validationResponse(result.issues)
      return NextResponse.json(result.settings)
    }
  }

  if (resource === "rules") {
    if (!id && method === "GET") {
      return NextResponse.json(listRules())
    }
    if (!id && method === "POST") {
      const body = await readJson(request)
      const result = createRule(body, actorFromRequest(request))
      if (!result.ok) return validationResponse(result.issues)
      return NextResponse.json(result.rule, { status: 201 })
    }
    if (id && !sub) {
      if (method === "PATCH" || method === "PUT") {
        const body = await readJson(request)
        const result = updateRule(id, body, actorFromRequest(request))
        if (!result.ok) {
          return NextResponse.json(
            { detail: result.message },
            { status: result.status }
          )
        }
        return NextResponse.json(result.rule)
      }
      if (method === "DELETE") {
        const result = deleteRule(id, actorFromRequest(request))
        if (!result.ok) {
          return NextResponse.json(
            { detail: result.message },
            { status: result.status }
          )
        }
        return NextResponse.json(result.rule)
      }
    }
  }

  if (resource === "activity" && !id && method === "GET") {
    const sp = request.nextUrl.searchParams
    const rawScope = sp.get("scope")
    const scope =
      rawScope === "errors" || rawScope === "changes" ? rawScope : "all"
    return NextResponse.json(
      listActivity({
        q: sp.get("q") ?? undefined,
        severity: sp.get("severity") ?? undefined,
        actor: sp.get("actor") ?? undefined,
        scope,
        from: sp.get("from") ?? undefined,
        to: sp.get("to") ?? undefined,
        highImpact: sp.get("highImpact") === "1",
        page: sp.get("page") ? Number(sp.get("page")) : undefined,
        pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
      })
    )
  }

  if (resource === "items") {
    if (!id && method === "GET") {
      const sp = request.nextUrl.searchParams
      return NextResponse.json(
        listItems({
          q: sp.get("q") ?? undefined,
          status: sp.get("status") ?? undefined,
          category: sp.get("category") ?? undefined,
          owner: sp.get("owner") ?? undefined,
          from: sp.get("from") ?? undefined,
          to: sp.get("to") ?? undefined,
          attention: sp.get("attention") === "1",
          sort: sp.get("sort") ?? undefined,
          dir: sp.get("dir") === "desc" ? "desc" : "asc",
          page: sp.get("page") ? Number(sp.get("page")) : undefined,
          pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
        })
      )
    }
    if (!id && method === "POST") {
      const body = await readJson(request)
      const result = createItem(body)
      if (!result.ok) return validationResponse(result.issues)
      return NextResponse.json(result.item, { status: 201 })
    }
    if (id === "bulk" && method === "POST") {
      const body = await readJson(request)
      const ids = Array.isArray(body.ids)
        ? body.ids.filter((v): v is string => typeof v === "string")
        : []
      const action = body.action
      if (action !== "pause" && action !== "resume" && action !== "delete") {
        return NextResponse.json(
          { detail: "Unsupported bulk action." },
          { status: 400 }
        )
      }
      return NextResponse.json(
        bulkActionItems(ids, action, actorFromRequest(request))
      )
    }
    if (id && !sub) {
      if (method === "GET") {
        const item = getItem(id)
        if (!item) {
          return NextResponse.json(
            { detail: "Item not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(item)
      }
      if (method === "PATCH" || method === "PUT") {
        const body = await readJson(request)
        const result = updateItem(id, body)
        if (!result.ok) {
          if (result.notFound) {
            return NextResponse.json(
              { detail: "Item not found." },
              { status: 404 }
            )
          }
          return validationResponse(result.issues ?? [])
        }
        return NextResponse.json(result.item)
      }
      if (method === "DELETE") {
        const result = transitionItem(id, "delete", actorFromRequest(request))
        if (!result.ok) {
          return NextResponse.json(
            { detail: result.message },
            { status: result.status }
          )
        }
        return NextResponse.json(result.item)
      }
    }
    if (
      id &&
      method === "POST" &&
      (sub === "pause" || sub === "resume" || sub === "restore")
    ) {
      const result = transitionItem(id, sub, actorFromRequest(request))
      if (!result.ok) {
        return NextResponse.json(
          { detail: result.message },
          { status: result.status }
        )
      }
      return NextResponse.json(result.item)
    }
  }

  return NextResponse.json({ detail: "Not found" }, { status: 404 })
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
export const DELETE = handle
