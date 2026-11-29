import { describe, expect, it } from "bun:test"
import { tool } from "@opencode-ai/plugin"

import { argsToJsonSchema } from "../../normalize-tool-arg-schemas"
import { createToolTransformAdapter, toV2ToolResult } from "./tool"
import type { V2Dispatch, V2ToolEditor, V2ToolInfo } from "../types"

type JsonSchemaLike = { type?: string; description?: string }

describe("argsToJsonSchema", () => {
  it("converts describe-outermost and optional args without the cross-zod object conversion", () => {
    // given: arg shapes where z.object(args).toJSONSchema() throws seen.ref across zod copies
    const args = {
      plain: tool.schema.string(),
      described: tool.schema.string().describe("a described string"),
      optionalOnly: tool.schema.string().optional(),
      optionalDescribe: tool.schema.string().optional().describe("optional described"),
      describeOptional: tool.schema.string().describe("describe first").optional(),
    }

    // when: the per-arg converter builds the object schema
    const schema = argsToJsonSchema(args)

    // then: every arg converted and only non-optional def types are required
    expect(schema.type).toBe("object")
    const properties = schema.properties as Record<string, JsonSchemaLike>
    expect(properties.plain?.type).toBe("string")
    expect(properties.described?.type).toBe("string")
    expect(properties.described?.description).toBe("a described string")
    expect(properties.optionalOnly?.type).toBe("string")
    expect(properties.optionalDescribe?.description).toBe("optional described")
    expect(properties.describeOptional?.description).toBe("describe first")
    expect(schema.required).toEqual(["plain", "described"])
    expect(schema.additionalProperties).toBe(false)
  })

  it("omits required when every arg is optional", () => {
    // given: a single optional arg
    // when: the converter builds the object schema
    const schema = argsToJsonSchema({ maybe: tool.schema.string().optional() })

    // then: no required key is emitted
    expect(schema.required).toBeUndefined()
    expect(schema.type).toBe("object")
  })
})

describe("toV2ToolResult", () => {
  it("turns a bare string into model content", () => {
    // given: a v1 executor that answers with prose
    // when: the adapter normalizes it
    // then: v2 receives content and no output key
    expect(toV2ToolResult("hello")).toEqual({ content: "hello" })
  })

  it("maps v1 output onto content and keeps metadata", () => {
    // given: a v1 structured result
    // when: the adapter normalizes it
    const result = toV2ToolResult({ title: "t", output: "body", metadata: { a: 1 } })

    // then: only content and metadata survive, because a no-output v2 tool rejects `output`
    expect(result).toEqual({ content: "body", metadata: { a: 1 } })
  })

  it("serializes a non-string output", () => {
    // given: a v1 executor returning JSON-shaped output
    // when: the adapter normalizes it
    // then: content is the serialized value
    expect(toV2ToolResult({ output: { rows: 2 } })).toEqual({ content: '{"rows":2}' })
  })

  it("leaves an already-v2 result untouched", () => {
    // given: a tool that answers in the v2 shape
    // when: the adapter normalizes it
    // then: nothing changes
    const already = { content: [{ type: "text", text: "x" }], metadata: { b: 2 } }
    expect(toV2ToolResult(already)).toEqual(already)
  })
})

describe("createToolTransformAdapter", () => {
  it("registers v1 tools whose string results survive the v2 boundary", async () => {
    // given: a v1 dispatch tool returning a string
    const dispatch = {
      tool: { probe: { description: "probe", args: {}, execute: async () => "probe output" } },
    } as unknown as V2Dispatch
    const added: V2ToolInfo[] = []
    const editor: V2ToolEditor = {
      add: (value) => {
        added.push(value)
      },
      list: () => [],
      update: () => {},
    }

    // when: the adapter registers it
    await createToolTransformAdapter(dispatch)(editor)
    const result = await added[0]!.execute()

    // then: the registered executor answers with content, not with a bare string
    expect(added[0]!.name).toBe("probe")
    expect(result).toEqual({ content: "probe output" })
  })
})