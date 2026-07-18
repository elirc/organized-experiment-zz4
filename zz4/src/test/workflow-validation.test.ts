import { describe, expect, it } from "vitest";

import { formDefinitionSchema } from "@/lib/validation/workflow-schemas";

describe("formDefinitionSchema", () => {
  it("rejects a SELECT field that has no options", () => {
    // This test matters because admin-authored form JSON is one of the easiest ways to smuggle broken config into production.
    // It catches a class of runtime crashes where the UI and API try to render or validate an impossible field definition.
    expect(() =>
      formDefinitionSchema.parse({
        fields: [
          {
            key: "accessLevel",
            label: "Access level",
            type: "SELECT",
            required: true,
          },
        ],
      }),
    ).toThrowError(/require at least one option/i);
  });
});
