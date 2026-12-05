import { ErrorBlock } from "@/components/kit/states"

const TRACE = `SyncError: upstream schema mismatch for batch 40129
Call log:
  - validating catalog payload for item-010 (export-bundler)
  File "/srv/workspace/sync/worker.py", line 88, in apply_batch
    validate_schema(payload, strict=True)
  File "/srv/workspace/sync/schema.py", line 142, in validate_schema
    raise SyncError(f"missing required field: {field}")`

export function ErrorOutputExample() {
  return <ErrorBlock label="traceback">{TRACE}</ErrorBlock>
}
