// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract x402Executor is Ownable, ReentrancyGuard {
    mapping(address => bool) public authorizedCallers;

    event PaymentExecuted(address indexed to, uint256 amount);
    event AuthorizedCallerUpdated(address indexed caller, bool allowed);

    modifier onlyAuthorized() {
        require(authorizedCallers[msg.sender], "not authorized");
        _;
    }

    constructor(address initialOwner) {
        _transferOwnership(initialOwner);
    }

    function setAuthorizedCaller(address caller, bool allowed) external onlyOwner {
        authorizedCallers[caller] = allowed;
        emit AuthorizedCallerUpdated(caller, allowed);
    }

    function executePayment(address payable to, uint256 amount) external onlyAuthorized nonReentrant {
        require(to != address(0), "invalid to");
        require(amount > 0, "invalid amount");
        require(address(this).balance >= amount, "insufficient funds");
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "transfer failed");
        emit PaymentExecuted(to, amount);
    }

    receive() external payable {}
}
