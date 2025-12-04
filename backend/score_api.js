import fs from "fs";
import path from "path";

const DEFAULT_DB = path.join(process.cwd(), "x402-payroll-agent", "backend", "data", "scores.json");

export class ScoreStore {
  constructor(dbPath = DEFAULT_DB) {
    this.dbPath = dbPath;
    this.dataDir = path.dirname(dbPath);
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    this.state = { employees: {}, history: [] };
    this._load();
  }

  _load() {
    if (fs.existsSync(this.dbPath)) {
      this.state = JSON.parse(fs.readFileSync(this.dbPath, "utf8"));
    }
  }

  _persist() {
    fs.writeFileSync(this.dbPath, JSON.stringify(this.state, null, 2));
  }

  upsertScores(scorePayload) {
    const timestamp = scorePayload.timestamp || new Date().toISOString();
    Object.entries(scorePayload.scores || {}).forEach(([name, score]) => {
      const record = this.state.employees[name] || { name, contributionScore: 0, payrollHistory: [] };
      record.contributionScore = score;
      record.updatedAt = timestamp;
      this.state.employees[name] = record;
    });
    this.state.history.push({ type: "score", timestamp, payload: scorePayload });
    this._persist();
    return this.state.employees;
  }

  addPayrollEntry(entry) {
    this.state.history.push({ type: "payroll", ...entry });
    const employees = entry.employees || [];
    employees.forEach((emp) => {
      const record = this.state.employees[emp.name] || { name: emp.name, contributionScore: 0, payrollHistory: [] };
      record.payrollHistory = record.payrollHistory || [];
      record.payrollHistory.push({ cycleId: entry.cycleId, amount: emp.amount, timestamp: entry.timestamp });
      this.state.employees[emp.name] = record;
    });
    this._persist();
  }

  listEmployees() {
    return Object.values(this.state.employees);
  }

  payrollHistory(limit = 20) {
    return this.state.history
      .filter((item) => item.type === "payroll")
      .slice(-limit)
      .reverse();
  }
}
