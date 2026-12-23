import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedMember } from "@/lib/auth";
import { mutateStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = await getAuthenticatedMember();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { preferences?: string };
    const preferences = (body.preferences ?? "").trim();

    if (preferences.length < 3) {
      return NextResponse.json(
        { error: "Please write a few helpful gift hints or preferences." },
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

      const member = store.members[idx];
      const nextStep = member.completed ? 3 : 2;
      store.members[idx] = {
        ...member,
        preferences,
        currentStep: nextStep,
      };

      return {
        store,
        result: {
          ok: true,
          currentStep: nextStep,
          preferences,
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
