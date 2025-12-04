# x402 Payroll Agent

Enterprise-ready payroll automation on Avalanche that links GitHub/Jira/Notion activity to an on-chain salary rules engine, executes disbursements through the x402 executor, and exposes a realtime dashboard plus MCP backend.

## Architecture Diagram
```mermaid
graph TD
    subgraph Data Layer
        GH[GitHub Collector]
        JR[Jira Collector]
        NT[Notion Collector]
    end
    subgraph AI Payroll Engine
        SC[ContributionScorer]
        LLM[LLM Rules Engine]
    end
    subgraph Agent Scheduler
        SCH[Scheduler]
    end
    subgraph Backend
        API[MCP Server / Score API]
        PC[Payment Controller]
    end
    subgraph Smart Contracts
        PY[Payroll.sol]
        BP[BatchPay.sol]
        X4[x402Executor.sol]
    end
    subgraph Frontend
        UI[Next.js Dashboard]
    end

    GH --> SC
    JR --> SC
    NT --> SC
    SC --> SCH
    SCH --> API
    SCH --> PC
    PC --> PY
    PY --> BP --> X4 -->|AVAX payouts| Employees
    API --> UI
    SCH --> LLM --> UI
```

## Smart Contract Overview
- **Payroll.sol** (`solc ^0.8.20`): Ownable registry of employees, contribution scores, and bonus tiers. Enforces configurable cadence, emits `PayrollCycleExecuted`, and routes batched payouts through `BatchPay`.
- **BatchPay.sol**: Minimal router that can only be called by the Payroll contract. Forwards each payment to the executor and emits batch telemetry.
- **x402Executor.sol**: Reentrancy-guarded payment primitive with explicit caller allow-list and `PaymentExecuted` audit trail.
- **Testing**: Hardhat suite (`smart-contracts/test/payroll.test.js`) simulates tiered scoring, cadence handling, unauthorized access, and reentrancy attack attempts. Run with `cd smart-contracts && npm install && npx hardhat test`.

## Contribution Scoring Logic
1. **Collectors** (agent/collector):
   - GitHub metrics weighted as `commit=1`, `mergedPR=5`, `issuesClosed=2`.
   - Jira completed tasks and story points counted via configurable JQL.
   - Notion deliverables counted per owner.
2. **ContributionScorer** (`agent/payroll_engine/scoring.py`): merges sources, applies weights (GitHub 0.4 / Jira 0.35 / Notion 0.25), and normalizes to a 0–10k CS.
3. **LLM Rules Engine** (`agent/payroll_engine/llm_rules.py`): optional OpenAI call for explainable salary adjustments, with deterministic fallback using salary bands, role multipliers, penalties, and bonus tiers.

## Backend / API Surface
| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Readiness probe |
| `GET` | `/employees` | Current roster with CS + payroll history |
| `GET` | `/payroll-history` | Last 20 payroll cycles (cycleId, timestamp, txHash) |
| `POST` | `/update-score` | `{ timestamp, scores: { address: cs } }` payload from scheduler |
| `POST` | `/payroll-preview` | Optional LLM salary preview cache |
| `POST` | `/pay` | Triggers `Payroll.executePayrollCycle()` via `PaymentController` and records batch |

`backend/payment_controller.js` owns Avalanche RPC, nonce retries, and optional rules validation via `RULES_ENDPOINT`. `backend/score_api.js` persists scores and payroll history to JSON for UI consumption.

## Agent Workflow
1. `scheduler.py` (cron/dæmon) calls each collector, merges/normalizes scores, and POSTs `/update-score` on the MCP server.
2. Scheduler optionally requests payroll preview decisions from the LLM engine and pushes them to `/payroll-preview`.
3. On schedule or manual command it POSTs `/pay`, prompting the backend to execute the on-chain payroll transaction.
4. Executed cycles flow through BatchPay → x402Executor, emitting on-chain events and updating backend history.

## Frontend Dashboard
- Built with Next.js/React (`frontend/`).
- `dashboard.jsx` surfaces contribution scores, salary breakdowns, countdown to next payroll, manual override form, and payment history table with Snowtrace links.
- Uses SWR for realtime polling of backend endpoints and Avalanche-inspired theming.

## Deployment Guide
### 1. Deploy Smart Contracts (Avalanche Fuji)
1. `cd smart-contracts && npm install`.
2. Set `PRIVATE_KEY` and `AVALANCHE_FUJI_RPC_URL` env vars.
3. Deploy via Hardhat (example): `npx hardhat run --network fuji scripts/deploy.js` (write script referencing `Payroll`, `BatchPay`, `x402Executor`).
4. Authorize `BatchPay` on `x402Executor`, set payroll cadence, bonus tiers, and score keeper wallet.

### 2. Provision Backend MCP Server
1. `cd backend && npm install`.
2. Create `.env` with:
   ```bash
   PORT=4000
   RPC_URL=https://api.avax-test.network/ext/bc/C/rpc
   PRIVATE_KEY=0x...
   PAYROLL_CONTRACT=0x...
   X402_EXECUTOR=0x...
   RULES_ENDPOINT=http://localhost:8000/rules
   ```
3. Start server: `npm start`. Backend exposes REST endpoints and writes state to `backend/data/scores.json`.

### 3. Run Collectors + Scheduler
1. Install Python deps (`requests`, `python-dotenv`, etc.).
2. Configure environment variables for GitHub/Jira/Notion tokens.
3. Execute `python agent/scheduler.py` or wrap with cron/containers. Use `auto_pay=True` to trigger `/pay` automatically or manual CLI for on-demand runs.

### 4. Build & Deploy Frontend
1. `cd frontend && npm install`.
2. Set `NEXT_PUBLIC_BACKEND_URL=https://your-api` and optional `NEXT_PUBLIC_PAYROLL_CADENCE` seconds.
3. `npm run dev` for local or `npm run build && npm run start` for production. Deploy static output via Vercel/Netlify or containerize.

## Testing & Automation
- **Solidity**: `cd smart-contracts && npm install && npx hardhat test`.
- **Backend**: `cd backend && npm install && npm test` (Node test runner for the score store).
- **CI**: `.github/workflows/ci.yml` installs deps and runs both suites on every push/PR.

## Manual Operations
- Manual override page (`/manual-override`) pushes emergency payments to `/pay`.
- Scheduler cadence configurable via `scheduler.start(cadence_seconds=...)`.
- Contribution weighting tunable in `agent/payroll_engine/scoring.py` and `Payroll.setBonusRules` for on-chain alignment.
