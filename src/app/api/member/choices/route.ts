import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedMember } from "@/lib/auth";
import { computeGrayedOutIds, computePopularity, mutateStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = await getAuthenticatedMember();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { choices?: string[] };
    const choices = Array.isArray(body.choices) ? body.choices : [];

    if (choices.length !== 3) {
      return NextResponse.json(
        { error: "Please select exactly 3 family members in order of preference." },
        { status: 400 }
      );
    }

    if (new Set(choices).size !== 3) {
      return NextResponse.json(
        { error: "Your 3 choices must be 3 different people." },
        { status: 400 }
      );
    }

    const result = await mutateStore((store) => {
      if (store.isAssigned) {
        return { store, result: { error: "Assignments are already finalized.", status: 403 } };
      }

      const idx = store.members.findIndex((m) => m.id === session.memberId);
      if (idx === -1) {
        return { store, result: { error: "Member not found.", status: 404 } };
      }

      const me = store.members[idx];
      if (!me.preferences.trim()) {
        return {
          store,
          result: { error: "Please complete Step 1 (your gift preferences) first.", status: 400 },
        };
      }

      const validIds = new Set(store.members.filter((m) => m.id !== me.id).map((m) => m.id));
      for (const id of choices) {
        if (!validIds.has(id)) {
          return {
            store,
            result: { error: "One or more selected members are invalid.", status: 400 },
          };
        }
      }

      // Enforce graying-out rule on the backend as well
      const popularity = computePopularity(store.members);
      const grayedOutIds = computeGrayedOutIds(store.members, me.id, popularity);
      for (const id of choices) {
        if (grayedOutIds.has(id)) {
          return {
            store,
            result: {
              error:
                "One of your selections is currently dimmed because they are already very popular. Please pick someone else!",
              status: 400,
            },
          };
        }
      }

      store.members[idx] = {
        ...me,
        choices,
        completed: true,
        currentStep: 3,
      };

      return {
        store,
        result: {
          ok: true,
          currentStep: 3,
          completed: true,
          choices,
        },
      };
    });

    if ("error" in result && typeof result.status === "number") {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
