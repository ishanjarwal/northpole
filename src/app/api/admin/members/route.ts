import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { encodeMemberMagicToken, isAdminAuthenticated } from "@/lib/auth";
import { mutateStore, readStore } from "@/lib/store";

function generateUniqueCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 500; attempt++) {
    const code = String(crypto.randomInt(1000, 10000));
    if (!existingCodes.has(code)) return code;
  }
  throw new Error("Could not generate a unique 4-digit code.");
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = await readStore();
  // Strictly omit preferences, choices, and assignedToId from admin view!
  const members = store.members.map((m) => ({
    id: m.id,
    name: m.name,
    username: m.username,
    code: m.code,
    avatar: m.avatar,
    magicToken: encodeMemberMagicToken(m.username, m.code),
    completed: m.completed,
    currentStep: m.currentStep,
    createdAt: m.createdAt,
  }));

  const totalCount = members.length;
  const completedCount = members.filter((m) => m.completed).length;
  const allCompleted = totalCount >= 4 && completedCount === totalCount;
  const baseUrl = (process.env.BASE_URL || process.env.NEXT_PUBLIC_BASE_URL || "")
    .trim()
    .replace(/\/+$/, "");

  return NextResponse.json({
    members,
    totalCount,
    completedCount,
    allCompleted,
    isAssigned: store.isAssigned,
    assignedAt: store.assignedAt,
    baseUrl,
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      username?: string;
      avatar?: string;
    };

    const name = (body.name ?? "").trim();
    const username = (body.username ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "");
    const avatar = body.avatar?.trim() || undefined;

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Full name must be at least 2 characters." },
        { status: 400 }
      );
    }

    if (!username || username.length < 2) {
      return NextResponse.json(
        { error: "Username must be at least 2 characters (letters, numbers, _, ., -)." },
        { status: 400 }
      );
    }

    if (avatar && !avatar.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Avatar must be a valid image data URL." },
        { status: 400 }
      );
    }

    const result = await mutateStore((store) => {
      if (store.isAssigned) {
        return {
          store,
          result: { error: "Cannot add members after assignments are finalized.", status: 403 },
        };
      }

      if (store.members.some((m) => m.username.toLowerCase() === username)) {
        return {
          store,
          result: { error: `Username "${username}" is already taken.`, status: 409 },
        };
      }

      const existingCodes = new Set(store.members.map((m) => m.code));
      const code = generateUniqueCode(existingCodes);
      const id = crypto.randomUUID();

      const newMember = {
        id,
        name,
        username,
        code,
        avatar,
        preferences: "",
        choices: [],
        currentStep: 1 as const,
        completed: false,
        assignedToId: null,
        createdAt: new Date().toISOString(),
      };

      store.members.push(newMember);

      return {
        store,
        result: {
          ok: true,
          member: {
            id: newMember.id,
            name: newMember.name,
            username: newMember.username,
            code: newMember.code,
            avatar: newMember.avatar,
            magicToken: encodeMemberMagicToken(newMember.username, newMember.code),
            completed: newMember.completed,
            currentStep: newMember.currentStep,
            createdAt: newMember.createdAt,
          },
        },
      };
    });

    if ("error" in result && typeof result.status === "number") {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
