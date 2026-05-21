// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address owner) external view returns (uint256);
}

/**
 * @title ArcChatbotPayment
 * @notice Simple payment contract for Arc Chatbot.
 * Users approve USDC then call pay() to record a payment on-chain.
 * Owner can withdraw accumulated USDC anytime.
 */
contract ArcChatbotPayment {
    address public immutable usdc;
    uint256 public immutable price;
    address public owner;
    bool public paused;

    uint256 public totalPayments;

    event Payment(address indexed payer, uint256 amount, uint256 timestamp);
    event Withdrawn(address indexed to, uint256 amount);
    event OwnerChanged(address indexed previousOwner, address indexed newOwner);
    event PausedChanged(bool paused);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "Paused");
        _;
    }

    /// @param _usdc address of the USDC token contract on Arc
    /// @param _price payment amount in USDC's smallest units (5_000_000 for 5 USDC at 6 decimals)
    constructor(address _usdc, uint256 _price) {
        require(_usdc != address(0), "USDC address required");
        require(_price > 0, "Price must be > 0");
        usdc = _usdc;
        price = _price;
        owner = msg.sender;
        emit OwnerChanged(address(0), msg.sender);
    }

    /// @notice Pay for chatbot access.
    /// Requires the caller to have approved this contract for at least `price` USDC first.
    function pay() external whenNotPaused {
        require(
            IERC20(usdc).transferFrom(msg.sender, address(this), price),
            "USDC transfer failed"
        );
        totalPayments += 1;
        emit Payment(msg.sender, price, block.timestamp);
    }

    /// @notice Owner withdraws all USDC held by this contract.
    function withdraw() external onlyOwner {
        uint256 balance = IERC20(usdc).balanceOf(address(this));
        require(balance > 0, "Nothing to withdraw");
        require(IERC20(usdc).transfer(owner, balance), "USDC transfer failed");
        emit Withdrawn(owner, balance);
    }

    /// @notice Pause / unpause payments (only owner).
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit PausedChanged(_paused);
    }

    /// @notice Transfer ownership.
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Zero address");
        emit OwnerChanged(owner, newOwner);
        owner = newOwner;
    }
}
