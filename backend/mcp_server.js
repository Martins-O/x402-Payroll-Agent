import express from "express";
import dotenv from "dotenv";
import winston from "winston";

import { PaymentController } from "./payment_controller.js";
import { ScoreStore } from "./score_api.js";

dotenv.config();

const logger = winston.createLogger({
  level: "info",
  transports: [new winston.transports.Console({ format: winston.format.simple() })],
});

const app = express();
app.use(express.json());

const store = new ScoreStore();
const controller = new PaymentController({
  rpcUrl: process.env.RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc",
  privateKey: process.env.PRIVATE_KEY || "0x" + "1".repeat(64),
  payrollAddress: process.env.PAYROLL_CONTRACT || "0x0000000000000000000000000000000000000000",
  executorAddress: process.env.X402_EXECUTOR || "0x0000000000000000000000000000000000000000",
  rulesEndpoint: process.env.RULES_ENDPOINT,
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.post("/update-score", (req, res) => {
  const data = store.upsertScores(req.body || {});
  res.json({ employees: data });
});

app.get("/employees", (_req, res) => {
  res.json({ employees: store.listEmployees() });
});

app.get("/payroll-history", (_req, res) => {
  res.json({ history: store.payrollHistory() });
});

app.post("/payroll-preview", async (req, res) => {
  store.state.preview = req.body;
  res.json({ status: "cached" });
});

app.post("/pay", async (req, res) => {
  try {
    const result = await controller.triggerPayrollCycle();
    store.addPayrollEntry({
      cycleId: result.cycleId,
      totalPaid: result.totalPaid,
      employeeCount: result.employeeCount,
      timestamp: new Date().toISOString(),
      employees: req.body?.employees || result.preview,
      txHash: result.hash,
    });
    res.json(result);
  } catch (error) {
    logger.error("Payroll execution failed", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/manual-pay", async (req, res) => {
  try {
    const { wallet, amountWei } = req.body || {};
    if (!wallet || !amountWei) {
      return res.status(400).json({ error: "wallet and amountWei required" });
    }
    const receipt = await controller.manualPayment(wallet, amountWei);
    store.addPayrollEntry({
      cycleId: `manual-${Date.now()}`,
      totalPaid: amountWei,
      employeeCount: 1,
      timestamp: new Date().toISOString(),
      employees: [{ name: wallet, wallet, amount: amountWei }],
      txHash: receipt.hash,
    });
    res.json({ hash: receipt.hash });
  } catch (error) {
    logger.error("Manual payment failed", error);
    res.status(500).json({ error: error.message });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => logger.info(`MCP server listening on port ${port}`));
