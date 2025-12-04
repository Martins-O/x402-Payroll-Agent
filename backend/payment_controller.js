import axios from "axios";
import { ethers } from "ethers";

const PAYROLL_ABI = [
  "function executePayrollCycle() returns (bytes32)",
  "function calculatePay(address employee) view returns (uint256)",
  "function employeesCount() view returns (uint256)",
  "function getEmployeeAt(uint256 index) view returns (address)",
  "event PayrollCycleExecuted(bytes32 indexed cycleId, uint256 totalPaid, uint256 employeeCount)"
];

const X402_EXECUTOR_ABI = ["function executePayment(address to, uint256 amount)", "function authorizedCallers(address) view returns (bool)"];

export class PaymentController {
  constructor({
    rpcUrl,
    privateKey,
    payrollAddress,
    executorAddress,
    rulesEndpoint,
    maxRetries = 3,
  }) {
    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    this.wallet = new ethers.Wallet(privateKey, this.provider);
    this.payroll = new ethers.Contract(payrollAddress, PAYROLL_ABI, this.wallet);
    this.executor = new ethers.Contract(executorAddress, X402_EXECUTOR_ABI, this.wallet);
    this.rulesEndpoint = rulesEndpoint;
    this.maxRetries = maxRetries;
  }

  async previewPayroll() {
    const count = Number(await this.payroll.employeesCount());
    const results = [];
    for (let i = 0; i < count; i += 1) {
      const address = await this.payroll.getEmployeeAt(i);
      const amountWei = await this.payroll.calculatePay(address);
      results.push({ name: address, wallet: address, amountWei: amountWei.toString() });
    }
    return results;
  }

  async validateWithRules(employees) {
    if (!this.rulesEndpoint) {
      return employees;
    }
    const payload = { employees: employees.map((emp) => ({
      employee: emp.name,
      wallet: emp.wallet,
      proposed_amount: emp.amountWei,
    })) };
    const { data } = await axios.post(this.rulesEndpoint, payload, { timeout: 15000 });
    return data.employees || employees;
  }

  async triggerPayrollCycle() {
    const preview = await this.previewPayroll();
    await this.validateWithRules(preview);
    const tx = await this._withRetry(() => this.payroll.executePayrollCycle());
    const receipt = await tx.wait();
    const event = receipt.logs
      .map((log) => {
        try {
          return this.payroll.interface.parseLog(log);
        } catch (err) {
          return null;
        }
      })
      .find(Boolean);
    const cycleId = event ? event.args.cycleId : null;
    const totalPaid = event ? event.args.totalPaid : null;
    const employeeCount = event ? event.args.employeeCount : null;
    return {
      cycleId,
      hash: receipt.hash,
      gasUsed: receipt.gasUsed?.toString(),
      totalPaid: totalPaid ? totalPaid.toString() : null,
      employeeCount: employeeCount ? Number(employeeCount) : null,
      preview,
    };
  }

  async manualPayment(to, amountWei) {
    const tx = await this._withRetry(() => this.executor.executePayment(to, amountWei));
    return tx.wait();
  }

  async _withRetry(fn) {
    let attempt = 0;
    let lastError;
    while (attempt < this.maxRetries) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
    throw lastError;
  }
}
