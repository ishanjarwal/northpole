import type { Member } from "./store";

const INF = 1_000_000_000;

/**
 * Solves the Minimum-Cost Perfect Bipartite Matching (Hungarian / Jonker-Volgenant O(N^3))
 * to assign each member exactly one other member (1-to-1 bijection, no self-assignments),
 * maximizing the number of members who receive one of their top 3 choices.
 */
export function computeOptimalAssignments(members: Member[]): Record<string, string> {
  const n = members.length;
  if (n < 2) {
    throw new Error("At least 2 members are required for gift assignment.");
  }

  // Build N x N cost matrix (1-indexed for standard Hungarian algorithm)
  // Row i = giver (members[i - 1]), Col j = receiver (members[j - 1])
  const cost: number[][] = Array.from({ length: n + 1 }, () => Array(n + 1).fill(100));

  for (let i = 1; i <= n; i++) {
    const giver = members[i - 1];
    for (let j = 1; j <= n; j++) {
      if (i === j) {
        cost[i][j] = INF; // Never assign a person to themselves
        continue;
      }
      const receiver = members[j - 1];
      const rank = giver.choices.indexOf(receiver.id);
      if (rank === 0) cost[i][j] = 0;       // 1st choice
      else if (rank === 1) cost[i][j] = 2;  // 2nd choice
      else if (rank === 2) cost[i][j] = 5;  // 3rd choice
      else cost[i][j] = 100;                // Fallback if top-3 matching is impossible
    }
  }

  // Standard O(N^3) Hungarian Algorithm (1-indexed)
  const u = Array(n + 1).fill(0);
  const v = Array(n + 1).fill(0);
  const p = Array(n + 1).fill(0);
  const way = Array(n + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = Array(n + 1).fill(INF);
    const used = Array(n + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = INF;
      let j1 = 0;

      for (let j = 1; j <= n; j++) {
        if (!used[j]) {
          const cur = cost[i0][j] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }

      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  // p[j] = i means giver i is assigned to receiver j
  const assignments: Record<string, string> = {};
  for (let j = 1; j <= n; j++) {
    const giverIdx = p[j] - 1;
    const receiverIdx = j - 1;
    if (giverIdx < 0 || giverIdx === receiverIdx) {
      throw new Error("Failed to compute a valid 1-to-1 derangement.");
    }
    assignments[members[giverIdx].id] = members[receiverIdx].id;
  }

  return assignments;
}
