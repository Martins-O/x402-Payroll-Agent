import test from "node:test";
import assert from "node:assert";
import fs from "fs";
import os from "os";
import path from "path";

import { ScoreStore } from "../score_api.js";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "score-store-"));
const dbPath = path.join(tmpDir, "scores.json");

const store = new ScoreStore(dbPath);

test("upsert and history", () => {
  const data = store.upsertScores({ timestamp: "2024-01-01T00:00:00Z", scores: { alice: 9000 } });
  assert.strictEqual(data.alice.contributionScore, 9000);
  store.addPayrollEntry({ cycleId: "0xabc", timestamp: "2024-01-02T00:00:00Z", employees: [{ name: "alice", amount: "100" }] });
  const history = store.payrollHistory();
  assert.strictEqual(history.length, 1);
  assert.strictEqual(history[0].cycleId, "0xabc");
});
