import { NextResponse } from "next/server";
import { getAuthenticatedMember } from "@/lib/auth";
import {
  computeGrayedOutIds,
  computePopularity,
  readStore,
} from "@/lib/store";

export async function GET() {
  const session = await getAuthenticatedMember();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = await readStore();
  const me = store.members.find((m) => m.id === session.memberId);
  if (!me) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (store.isAssigned && me.assignedToId) {
    const recipient = store.members.find((m) => m.id === me.assignedToId);
    return NextResponse.json({
      isAssigned: true,
      assignedAt: store.assignedAt,
      me: {
        id: me.id,
        name: me.name,
        username: me.username,
        avatar: me.avatar,
      },
      assignedRecipient: recipient
        ? {
            id: recipient.id,
            name: recipient.name,
            username: recipient.username,
            avatar: recipient.avatar,
            preferences: recipient.preferences,
          }
        : null,
    });
  }

  const popularity = computePopularity(store.members);
  const grayedOutIds = computeGrayedOutIds(store.members, me.id, popularity);

  const candidates = store.members
    .filter((m) => m.id !== me.id)
    .map((m) => ({
      id: m.id,
      name: m.name,
      username: m.username,
      avatar: m.avatar,
      isGrayedOut: grayedOutIds.has(m.id),
    }));

  return NextResponse.json({
    isAssigned: false,
    me: {
      id: me.id,
      name: me.name,
      username: me.username,
      avatar: me.avatar,
      preferences: me.preferences,
      choices: me.choices,
      currentStep: me.currentStep,
      completed: me.completed,
    },
    candidates,
    totalMembers: store.members.length,
    completedCount: store.members.filter((m) => m.completed).length,
  });
}
