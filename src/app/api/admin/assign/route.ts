import { NextResponse } from "next/server";
import { computeOptimalAssignments } from "@/lib/assign";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateStore } from "@/lib/store";

export async function POST() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await mutateStore((store) => {
    if (store.isAssigned) {
      return {
        store,
        result: { error: "Gift assignments have already been calculated.", status: 400 },
      };
    }

    if (store.members.length < 4) {
      return {
        store,
        result: {
          error: "At least 4 family members are needed so everyone can pick 3 others.",
          status: 400,
        },
      };
    }

    const incomplete = store.members.filter((m) => !m.completed);
    if (incomplete.length > 0) {
      return {
        store,
        result: {
          error: `${incomplete.length} member(s) have not completed their top 3 choices yet.`,
          status: 400,
        },
      };
    }

    const assignments = computeOptimalAssignments(store.members);
    store.members = store.members.map((m) => ({
      ...m,
      assignedToId: assignments[m.id],
    }));
    store.isAssigned = true;
    store.assignedAt = new Date().toISOString();

    return {
      store,
      result: {
        ok: true,
        isAssigned: true,
        assignedAt: store.assignedAt,
      },
    };
  });

  if ("error" in result && typeof result.status === "number") {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
