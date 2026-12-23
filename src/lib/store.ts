import { promises as fs } from "fs";
import path from "path";

export type StepNumber = 1 | 2 | 3;

export interface Member {
  id: string;
  name: string;
  username: string;
  code: string; // unique 4-digit code
  avatar?: string; // optional 64x64 base64 data URL
  preferences: string;
  choices: string[]; // ordered top 3 member IDs
  currentStep: StepNumber;
  completed: boolean;
  assignedToId?: string | null;
  createdAt: string;
}

export interface StoreData {
  members: Member[];
  isAssigned: boolean;
  assignedAt?: string;
}

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const DEFAULT_STORE: StoreData = {
  members: [],
  isAssigned: false,
};

// Simple in-process mutex queue so concurrent writes never interleave or corrupt JSON
let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureStoreFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    await fs.writeFile(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), "utf8");
  }
}

export async function readStore(): Promise<StoreData> {
  await ensureStoreFile();
  const raw = await fs.readFile(STORE_PATH, "utf8");
  try {
    const parsed = JSON.parse(raw) as StoreData;
    return {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      isAssigned: Boolean(parsed.isAssigned),
      assignedAt: parsed.assignedAt,
    };
  } catch {
    return { ...DEFAULT_STORE, members: [] };
  }
}

export type MutationResult =
  | { error: string; status: number }
  | { ok: true; error?: never; [key: string]: unknown };

export function mutateStore(
  mutator: (store: StoreData) => { store: StoreData; result: MutationResult }
): Promise<MutationResult> {
  const next = writeQueue.then(async () => {
    const current = await readStore();
    const { store: updated, result } = mutator(current);
    await ensureStoreFile();
    const tmpPath = `${STORE_PATH}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(updated, null, 2), "utf8");
    await fs.rename(tmpPath, STORE_PATH);
    return result;
  });

  writeQueue = next.catch(() => undefined);
  return next;
}

export function computePopularity(members: Member[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of members) {
    counts[m.id] = 0;
  }
  for (const m of members) {
    for (const targetId of m.choices) {
      if (targetId in counts) {
        counts[targetId] += 1;
      }
    }
  }
  return counts;
}

/**
 * Determines which candidate members should be grayed out for a given viewer
 * so that members with the highest popularity score are dimmed and everyone
 * gets picked into at least one person's top 3.
 * Never grays out so many people that fewer than 3 selectable candidates remain.
 */
export function computeGrayedOutIds(
  members: Member[],
  viewerId: string,
  popularity: Record<string, number>
): Set<string> {
  const others = members.filter((m) => m.id !== viewerId);
  if (others.length <= 3) {
    return new Set();
  }

  const counts = others.map((m) => popularity[m.id] ?? 0);
  const maxPop = Math.max(...counts);
  const minPop = Math.min(...counts);

  // If nobody has been picked yet or everyone has the exact same popularity, gray out nobody
  if (maxPop === 0 || maxPop === minPop) {
    return new Set();
  }

  const viewer = members.find((m) => m.id === viewerId);
  const viewerChoices = new Set(viewer?.choices ?? []);

  // Candidates at the highest popularity tier (excluding those already chosen by this viewer)
  const highestTier = others.filter(
    (m) => (popularity[m.id] ?? 0) === maxPop && !viewerChoices.has(m.id)
  );

  const grayed = new Set<string>();
  const availableCount = others.length;

  // Only gray out while keeping at least 3 selectable members
  for (const candidate of highestTier) {
    if (availableCount - grayed.size > 3) {
      grayed.add(candidate.id);
    }
  }

  return grayed;
}
