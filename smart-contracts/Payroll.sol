// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

interface IBatchPay {
    function batchPay(address[] calldata employees, uint256[] calldata amounts) external;
}

contract Payroll is Ownable {
    IBatchPay public batchPay;

    struct Employee {
        uint256 baseSalary;
        uint256 contributionScore; // expressed in basis points (0-10000)
        bool registered;
        uint256 lastPaid;
    }

    struct BonusRule {
        uint256 minScore;
        uint256 multiplierBps;
    }

    uint256 public payrollCadence;
    uint256 public lastPayrollTimestamp;
    uint256 public cycleCount;
    bytes32 public lastCycleId;

    uint256 public csWeightBps = 100; // how strongly CS influences bonus (default 1%)
    uint256 public maxBonusBps = 3000; // cap bonus to 30% of base salary

    BonusRule[] public bonusRules;

    mapping(address => Employee) public employees;
    address[] private employeeIndex;

    address public scoreKeeper;

    event EmployeeRegistered(address indexed employee, uint256 baseSalary);
    event EmployeeUpdated(address indexed employee, uint256 newSalary);
    event ContributionScoreUpdated(address indexed employee, uint256 score);
    event PayrollCycleExecuted(bytes32 indexed cycleId, uint256 totalPaid, uint256 employeeCount);
    event BatchPayContractUpdated(address indexed batchPay);
    event ScoreKeeperUpdated(address indexed scoreKeeper);
    event BonusRulesUpdated(uint256 csWeightBps, uint256 maxBonusBps);

    modifier onlyScoreKeeper() {
        require(msg.sender == scoreKeeper || msg.sender == owner(), "Not authorized");
        _;
    }

    constructor(address _batchPay, uint256 _cadenceSeconds, address _scoreKeeper) {
        require(_batchPay != address(0), "batchPay required");
        require(_cadenceSeconds > 0, "cadence required");
        batchPay = IBatchPay(_batchPay);
        payrollCadence = _cadenceSeconds;
        scoreKeeper = _scoreKeeper == address(0) ? msg.sender : _scoreKeeper;
    }

    function setBatchPay(address _batchPay) external onlyOwner {
        require(_batchPay != address(0), "invalid");
        batchPay = IBatchPay(_batchPay);
        emit BatchPayContractUpdated(_batchPay);
    }

    function setScoreKeeper(address _scoreKeeper) external onlyOwner {
        require(_scoreKeeper != address(0), "invalid");
        scoreKeeper = _scoreKeeper;
        emit ScoreKeeperUpdated(_scoreKeeper);
    }

    function registerEmployee(address employee, uint256 baseSalary) external onlyOwner {
        require(employee != address(0), "invalid employee");
        require(baseSalary > 0, "salary required");
        Employee storage record = employees[employee];
        if (!record.registered) {
            record.registered = true;
            employeeIndex.push(employee);
            emit EmployeeRegistered(employee, baseSalary);
        } else {
            emit EmployeeUpdated(employee, baseSalary);
        }
        record.baseSalary = baseSalary;
    }

    function setBonusRules(
        uint256[] calldata minScores,
        uint256[] calldata multiplierBps,
        uint256 _csWeightBps,
        uint256 _maxBonusBps
    ) external onlyOwner {
        require(minScores.length == multiplierBps.length, "length mismatch");
        delete bonusRules;
        for (uint256 i = 0; i < minScores.length; i++) {
            bonusRules.push(BonusRule({minScore: minScores[i], multiplierBps: multiplierBps[i]}));
        }
        csWeightBps = _csWeightBps;
        maxBonusBps = _maxBonusBps;
        emit BonusRulesUpdated(_csWeightBps, _maxBonusBps);
    }

    function updateContributionScore(address employee, uint256 cs) external onlyScoreKeeper {
        require(employees[employee].registered, "not registered");
        employees[employee].contributionScore = cs;
        emit ContributionScoreUpdated(employee, cs);
    }

    function calculatePay(address employee) public view returns (uint256) {
        Employee memory record = employees[employee];
        require(record.registered, "not registered");
        uint256 bonusBps = determineBonus(record.contributionScore);
        uint256 csDerivedBps = (record.contributionScore * csWeightBps) / 10000;
        uint256 totalBonusBps = bonusBps + csDerivedBps;
        if (totalBonusBps > maxBonusBps) {
            totalBonusBps = maxBonusBps;
        }
        uint256 bonusAmount = (record.baseSalary * totalBonusBps) / 10000;
        return record.baseSalary + bonusAmount;
    }

    function executePayrollCycle() external onlyOwner returns (bytes32 cycleId) {
        require(employeeIndex.length > 0, "no employees");
        require(
            lastPayrollTimestamp == 0 || block.timestamp >= lastPayrollTimestamp + payrollCadence,
            "cadence not met"
        );
        uint256[] memory payments = new uint256[](employeeIndex.length);
        address[] memory recipients = new address[](employeeIndex.length);
        uint256 totalPaid;
        for (uint256 i = 0; i < employeeIndex.length; i++) {
            address employee = employeeIndex[i];
            uint256 payAmount = calculatePay(employee);
            payments[i] = payAmount;
            recipients[i] = employee;
            employees[employee].lastPaid = block.timestamp;
            totalPaid += payAmount;
        }
        cycleCount += 1;
        lastPayrollTimestamp = block.timestamp;
        cycleId = keccak256(abi.encode(block.timestamp, cycleCount, totalPaid));
        lastCycleId = cycleId;
        batchPay.batchPay(recipients, payments);
        emit PayrollCycleExecuted(cycleId, totalPaid, employeeIndex.length);
    }

    function determineBonus(uint256 cs) internal view returns (uint256) {
        uint256 selected;
        for (uint256 i = 0; i < bonusRules.length; i++) {
            if (cs >= bonusRules[i].minScore && bonusRules[i].multiplierBps > selected) {
                selected = bonusRules[i].multiplierBps;
            }
        }
        return selected;
    }

    function employeesCount() external view returns (uint256) {
        return employeeIndex.length;
    }

    function getEmployeeAt(uint256 index) external view returns (address) {
        require(index < employeeIndex.length, "out of bounds");
        return employeeIndex[index];
    }
}
