import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedMember } from "@/lib/auth";
import { mutateStore, StepNumber } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = await getAuthenticatedMember();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { step?: number };
    const step = Number(body.step) as StepNumber;
    if (![1, 2, 3].includes(step)) {
      return NextResponse.json({ error: "Invalid step." }, { status: 400 });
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
      // Can only go to step 3 if completed, or step 2 if preferences exist
      let allowedStep: StepNumber = step;
      if (step === 3 && !member.completed) allowedStep = member.preferences ? 2 : 1;
      if (step === 2 && !member.preferences.trim()) allowedStep = 1;

      store.members[idx] = {
        ...member,
        currentStep: allowedStep,
      };

      return { store, result: { ok: true, currentStep: allowedStep } };
    });

    if ("error" in result && typeof result.status === "number") {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
