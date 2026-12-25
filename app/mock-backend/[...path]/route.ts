import { NextResponse, type NextRequest } from "next/server"

import {
  bulkGroupStatus,
  bulkMarkExecutions,
  createGroup,
  getExecution,
  getGroup,
  getGroupReport,
  getPolicy,
  getReportsHub,
  getStreamReport,
  listChecks,
  listExecutions,
  listGroups,
  listPolicies,
  listSchedules,
  listSystemAudit,
  listSystemEvents,
  listTelemetry,
  resetStreamBaseline,
  triggerGroupReEval,
  updateGroup,
  updatePolicyEntry,
} from "@/app/demo/_lib/fleet-store"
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
  restoreRule,
  transitionItem,
  triggerRuntimeAction,
  updateItem,
  updateRule,
  updateSettings,
  type ValidationIssue,
} from "@/app/demo/_lib/store"
import { DEFAULT_OPERATOR_NAME, ashyMeta } from "@/lib/ashy-meta"
import { parsePageParam } from "@/lib/sort-url"

function actorFromRequest(request: NextRequest): string {
  const value = request.headers.get(ashyMeta.operatorHeader)?.trim()
  return value || DEFAULT_OPERATOR_NAME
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
    if (id && sub === "restore" && method === "POST") {
      const result = restoreRule(id)
      if (!result.ok) {
        return NextResponse.json(
          { detail: result.message },
          { status: result.status }
        )
      }
      return NextResponse.json(result.rule)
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
        sort: sp.get("sort") ?? undefined,
        page: sp.get("page") ? parsePageParam(sp.get("page")) : undefined,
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
          tags: sp.get("tags") ?? undefined,
          from: sp.get("from") ?? undefined,
          to: sp.get("to") ?? undefined,
          attention: sp.get("attention") === "1",
          sort: sp.get("sort") ?? undefined,
          dir:
            sp.get("dir") === "asc"
              ? "asc"
              : sp.get("dir") === "desc"
                ? "desc"
                : undefined,
          page: sp.get("page") ? parsePageParam(sp.get("page")) : undefined,
          pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
        })
      )
    }
    if (!id && method === "POST") {
      const body = await readJson(request)
      const result = createItem(body, actorFromRequest(request))
      if (!result.ok) return validationResponse(result.issues)
      return NextResponse.json(result.item, { status: 201 })
    }
    if (id === "bulk" && method === "POST") {
      const body = await readJson(request)
      const ids = Array.isArray(body.ids)
        ? body.ids.filter((v): v is string => typeof v === "string")
        : []
      const action = body.action
      if (
        action !== "pause" &&
        action !== "resume" &&
        action !== "delete" &&
        action !== "restore"
      ) {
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
        const result = updateItem(id, body, actorFromRequest(request))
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

  if (resource === "fleet") {
    const [, domain, arg1, arg2, arg3] = path
    const sp = request.nextUrl.searchParams

    if (domain === "executions") {
      if (!arg1 && method === "GET") {
        return NextResponse.json(
          listExecutions({
            q: sp.get("q") ?? undefined,
            filter: sp.get("filter") ?? undefined,
            sort: sp.get("sort") ?? undefined,
            dir:
              sp.get("dir") === "asc"
                ? "asc"
                : sp.get("dir") === "desc"
                  ? "desc"
                  : undefined,
            page: sp.get("page") ? parsePageParam(sp.get("page")) : undefined,
            pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
          })
        )
      }
      if (arg1 === "bulk" && method === "POST") {
        const body = await readJson(request)
        const keys = Array.isArray(body.keys)
          ? body.keys.filter((v): v is string => typeof v === "string")
          : []
        const action = body.action === "replay" ? "replay" : "ack"
        return NextResponse.json(
          bulkMarkExecutions(keys, action, actorFromRequest(request))
        )
      }
      if (arg1 && arg2 && method === "GET") {
        const ex = getExecution(arg1, arg2)
        if (!ex) {
          return NextResponse.json(
            { detail: "Execution not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(ex)
      }
    }

    if (domain === "groups") {
      if (!arg1 && method === "GET") {
        return NextResponse.json(
          listGroups({
            q: sp.get("q") ?? undefined,
            status: sp.get("status") ?? undefined,
            region: sp.get("region") ?? undefined,
          })
        )
      }
      if (!arg1 && method === "POST") {
        const body = await readJson(request)
        const res = createGroup(body, actorFromRequest(request))
        if (!res.ok) {
          return NextResponse.json({ detail: res.detail }, { status: 422 })
        }
        return NextResponse.json(res.group, { status: 201 })
      }
      if (arg1 === "bulk" && method === "POST") {
        const body = await readJson(request)
        const ids = Array.isArray(body.ids)
          ? body.ids.filter((v): v is string => typeof v === "string")
          : []
        const action = body.action === "paused" ? "paused" : "active"
        return NextResponse.json(
          bulkGroupStatus(ids, action, actorFromRequest(request))
        )
      }
      if (arg1 && !arg2 && method === "GET") {
        const grp = getGroup(arg1)
        if (!grp) {
          return NextResponse.json(
            { detail: "Group not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(grp)
      }
      if (arg1 && !arg2 && (method === "PATCH" || method === "PUT")) {
        const body = await readJson(request)
        const res = updateGroup(arg1, body, actorFromRequest(request))
        if (!res.ok) {
          return NextResponse.json(
            { detail: res.detail },
            { status: res.status }
          )
        }
        return NextResponse.json(res.group)
      }
      if (arg1 && arg2 === "reeval" && method === "POST") {
        const res = triggerGroupReEval(arg1, actorFromRequest(request))
        if (!res.ok) {
          return NextResponse.json(
            { detail: res.detail },
            { status: res.status }
          )
        }
        return NextResponse.json(res.group)
      }
    }

    if (domain === "policies") {
      if (!arg1 && method === "GET") {
        return NextResponse.json(listPolicies())
      }
      if (arg1 && !arg2 && method === "GET") {
        const pol = getPolicy(arg1)
        if (!pol) {
          return NextResponse.json(
            { detail: "Policy not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(pol)
      }
      if (arg1 && arg2 === "entries" && arg3 && method === "PATCH") {
        const body = await readJson(request)
        const pol = updatePolicyEntry(arg1, arg3, body, actorFromRequest(request))
        if (!pol) {
          return NextResponse.json(
            { detail: "Policy or check not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(pol)
      }
    }

    if (domain === "checks" && method === "GET") {
      return NextResponse.json(listChecks())
    }

    if (domain === "reports") {
      if (!arg1 && method === "GET") {
        return NextResponse.json(getReportsHub())
      }
      if (arg1 === "groups" && arg2 && method === "GET") {
        const rep = getGroupReport(arg2)
        if (!rep) {
          return NextResponse.json(
            { detail: "Group report not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(rep)
      }
      if (arg1 === "streams" && arg2 && !arg3 && method === "GET") {
        const rep = getStreamReport(arg2)
        if (!rep) {
          return NextResponse.json(
            { detail: "Stream report not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(rep)
      }
      if (
        arg1 === "streams" &&
        arg2 &&
        arg3 === "reset-baseline" &&
        method === "POST"
      ) {
        const rep = resetStreamBaseline(arg2, actorFromRequest(request))
        if (!rep) {
          return NextResponse.json(
            { detail: "Stream not found." },
            { status: 404 }
          )
        }
        return NextResponse.json(rep)
      }
    }

    if (domain === "schedules" && method === "GET") {
      return NextResponse.json(
        listSchedules({
          q: sp.get("q") ?? undefined,
          region: sp.get("region") ?? undefined,
          kind: sp.get("kind") ?? undefined,
        })
      )
    }

    if (domain === "telemetry" && method === "GET") {
      return NextResponse.json(
        listTelemetry({
          q: sp.get("q") ?? undefined,
          severity: sp.get("severity") ?? undefined,
          region: sp.get("region") ?? undefined,
        })
      )
    }

    if (domain === "system") {
      if (arg1 === "events" && method === "GET") {
        return NextResponse.json(
          listSystemEvents({
            q: sp.get("q") ?? undefined,
            region: sp.get("region") ?? undefined,
            severity: sp.get("severity") ?? undefined,
            sort: sp.get("sort") ?? undefined,
            page: sp.get("page") ? parsePageParam(sp.get("page")) : undefined,
            pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
          })
        )
      }
      if (arg1 === "audit" && method === "GET") {
        return NextResponse.json(
          listSystemAudit({
            q: sp.get("q") ?? undefined,
            resourceType: sp.get("resourceType") ?? undefined,
            sort: sp.get("sort") ?? undefined,
            page: sp.get("page") ? parsePageParam(sp.get("page")) : undefined,
            pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
          })
        )
      }
    }
  }

  return NextResponse.json({ detail: "Not found" }, { status: 404 })
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
export const DELETE = handle
