import { NextRequest, NextResponse } from "next/server";
import {
  COOKIE_NAMES,
  createMemberSessionCookieValue,
  decodeMemberMagicToken,
} from "@/lib/auth";
import { readStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      token?: string;
      username?: string;
      code?: string;
    };

    let username = (body.username ?? "").trim().toLowerCase();
    let code = (body.code ?? "").trim();

    if (body.token) {
      const decoded = decodeMemberMagicToken(body.token);
      if (!decoded) {
        return NextResponse.json(
          { error: "Invalid or corrupted magic login link." },
          { status: 400 }
        );
      }
      username = decoded.username.toLowerCase();
      code = decoded.code;
    }

    if (!username || !code) {
      return NextResponse.json(
        { error: "Username and 4-digit code are required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const member = store.members.find(
      (m) => m.username.toLowerCase() === username && m.code === code
    );

    if (!member) {
      return NextResponse.json(
        { error: "Invalid username or 4-digit secret code." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      member: {
        id: member.id,
        name: member.name,
        username: member.username,
        currentStep: member.currentStep,
        completed: member.completed,
      },
      isAssigned: store.isAssigned,
    });

    res.cookies.set(
      COOKIE_NAMES.MEMBER,
      createMemberSessionCookieValue(member.id, member.username),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 60, // 60 days
      }
    );

    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAMES.MEMBER);
  return res;
}
