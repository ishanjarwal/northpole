import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateStore } from "@/lib/store";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const result = await mutateStore((store) => {
    if (store.isAssigned) {
      return {
        store,
        result: { error: "Cannot remove members after assignments are finalized.", status: 403 },
      };
    }

    const exists = store.members.some((m) => m.id === id);
    if (!exists) {
      return { store, result: { error: "Member not found.", status: 404 } };
    }

    // Remove member and clean up any choices referencing them
    store.members = store.members
      .filter((m) => m.id !== id)
      .map((m) => {
        const filteredChoices = m.choices.filter((c) => c !== id);
        const wasCompleted = m.completed && filteredChoices.length === 3;
        return {
          ...m,
          choices: filteredChoices,
          completed: wasCompleted,
          currentStep: wasCompleted ? 3 : m.preferences ? 2 : 1,
        };
      });

    return { store, result: { ok: true } };
  });

  if ("error" in result && typeof result.status === "number") {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
