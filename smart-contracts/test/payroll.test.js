const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

const ONE_AVAX = ethers.parseEther("1");

describe("x402 Payroll stack", function () {
  async function deploySuiteFixture() {
    const [owner, scoreKeeper, employeeA, employeeB, outsider] = await ethers.getSigners();

    const Executor = await ethers.getContractFactory("x402Executor");
    const executor = await Executor.deploy(owner.address);
    await executor.waitForDeployment();

    const Batch = await ethers.getContractFactory("BatchPay");
    const batch = await Batch.deploy(await executor.getAddress(), ethers.ZeroAddress);
    await batch.waitForDeployment();

    const cadence = 7 * 24 * 60 * 60;
    const Payroll = await ethers.getContractFactory("Payroll");
    const payroll = await Payroll.deploy(await batch.getAddress(), cadence, scoreKeeper.address);
    await payroll.waitForDeployment();

    await batch.connect(owner).setPayrollContract(await payroll.getAddress());
    await executor.connect(owner).setAuthorizedCaller(await batch.getAddress(), true);

    await owner.sendTransaction({ to: await executor.getAddress(), value: ethers.parseEther("100") });

    await payroll
      .connect(owner)
      .setBonusRules([0, 6000, 8000], [0, 200, 500], 25, 4000);

    await payroll.connect(owner).registerEmployee(employeeA.address, ONE_AVAX);
    await payroll.connect(owner).registerEmployee(employeeB.address, ONE_AVAX * 2n);

    return { owner, scoreKeeper, employeeA, employeeB, outsider, executor, batch, payroll, cadence };
  }

  it("computes pay based on contribution score tiers", async function () {
    const { payroll, scoreKeeper, employeeA } = await loadFixture(deploySuiteFixture);

    await payroll.connect(scoreKeeper).updateContributionScore(employeeA.address, 9000);
    const pay = await payroll.calculatePay(employeeA.address);

    expect(pay).to.equal(ethers.parseEther("1.0522"));
  });

  it("runs payroll cycle and adheres to cadence", async function () {
    const { payroll, scoreKeeper, employeeA, employeeB, cadence } = await loadFixture(deploySuiteFixture);

    await payroll.connect(scoreKeeper).updateContributionScore(employeeA.address, 8000);
    await payroll.connect(scoreKeeper).updateContributionScore(employeeB.address, 5000);

    const balBeforeA = await ethers.provider.getBalance(employeeA.address);
    const balBeforeB = await ethers.provider.getBalance(employeeB.address);

    const tx = await payroll.executePayrollCycle();
    const receipt = await tx.wait();
    expect(receipt.logs.length).to.be.greaterThan(0);

    const balAfterA = await ethers.provider.getBalance(employeeA.address);
    const balAfterB = await ethers.provider.getBalance(employeeB.address);

    expect(balAfterA).to.be.gt(balBeforeA);
    expect(balAfterB).to.be.gt(balBeforeB);

    await expect(payroll.executePayrollCycle()).to.be.revertedWith("cadence not met");

    await time.increase(cadence + 1);
    await expect(payroll.executePayrollCycle()).to.emit(payroll, "PayrollCycleExecuted");
  });

  it("prevents unauthorized batch payments", async function () {
    const { batch, outsider } = await loadFixture(deploySuiteFixture);
    await expect(
      batch.connect(outsider).batchPay([outsider.address], [1])
    ).to.be.revertedWith("not payroll");
  });

  it("guards executor against reentrancy", async function () {
    const { owner, executor } = await loadFixture(deploySuiteFixture);
    const Malicious = await ethers.getContractFactory("MaliciousBatchPay");
    const malicious = await Malicious.deploy(await executor.getAddress());
    await malicious.waitForDeployment();

    const maliciousAddress = await malicious.getAddress();
    await executor.connect(owner).setAuthorizedCaller(maliciousAddress, true);
    await owner.sendTransaction({ to: await executor.getAddress(), value: ethers.parseEther("1") });

    await expect(
      malicious.attack(maliciousAddress, ethers.parseEther("0.2"))
    ).to.be.revertedWithCustomError(executor, "ReentrancyGuardReentrantCall");
  });
});
