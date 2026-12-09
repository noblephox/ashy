import { createFleetApi } from "@/app/demo/_lib/fleet-api"
import { backend } from "@/lib/server-api"

export const serverFleetApi = createFleetApi(backend)
