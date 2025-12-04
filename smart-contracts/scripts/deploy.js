const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with", deployer.address);

  const Executor = await hre.ethers.getContractFactory("x402Executor");
  const executor = await Executor.deploy(deployer.address);
  await executor.waitForDeployment();
  console.log("x402Executor:", await executor.getAddress());

  const Batch = await hre.ethers.getContractFactory("BatchPay");
  const batch = await Batch.deploy(await executor.getAddress(), deployer.address);
  await batch.waitForDeployment();
  console.log("BatchPay:", await batch.getAddress());

  const Payroll = await hre.ethers.getContractFactory("Payroll");
  const payroll = await Payroll.deploy(await batch.getAddress(), 7 * 24 * 60 * 60, deployer.address);
  await payroll.waitForDeployment();
  console.log("Payroll:", await payroll.getAddress());

  await batch.setPayrollContract(await payroll.getAddress());
  await executor.setAuthorizedCaller(await batch.getAddress(), true);
  console.log("Contracts wired up.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
