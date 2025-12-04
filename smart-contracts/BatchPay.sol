// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {x402Executor} from "./x402Executor.sol";

contract BatchPay is Ownable {
    x402Executor public executor;
    address public payrollContract;

    event PayrollContractUpdated(address indexed payroll);
    event ExecutorUpdated(address indexed executor);
    event BatchPaymentTriggered(address indexed initiator, uint256 totalAmount, uint256 batchSize);

    modifier onlyPayroll() {
        require(msg.sender == payrollContract, "not payroll");
        _;
    }

    constructor(address executorAddress, address payroll) {
        require(executorAddress != address(0), "executor required");
        executor = x402Executor(executorAddress);
        payrollContract = payroll;
    }

    function setPayrollContract(address payroll) external onlyOwner {
        payrollContract = payroll;
        emit PayrollContractUpdated(payroll);
    }

    function setExecutor(address executorAddress) external onlyOwner {
        require(executorAddress != address(0), "invalid");
        executor = x402Executor(executorAddress);
        emit ExecutorUpdated(executorAddress);
    }

    function batchPay(address[] calldata employees, uint256[] calldata amounts) external onlyPayroll {
        require(employees.length == amounts.length, "length mismatch");
        uint256 totalAmount;
        for (uint256 i = 0; i < employees.length; i++) {
            executor.executePayment(payable(employees[i]), amounts[i]);
            totalAmount += amounts[i];
        }
        emit BatchPaymentTriggered(msg.sender, totalAmount, employees.length);
    }
}
