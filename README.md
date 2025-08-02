# Day 8: Simple Lottery - Deployment Guide

## Smart Contract Features

### Core Functionality
- **Ticket Purchase**: Users can buy multiple lottery tickets with ETH
- **Random Winner Selection**: Pseudo-random winner selection when lottery ends
- **Prize Distribution**: 95% to winner, 5% to owner as fee
- **Multiple Lotteries**: Owner can start new lotteries after previous ones end
- **Claim System**: Winners must manually claim their prizes
- **History Tracking**: Complete history of all lotteries and user participation

### Security Features
- Access control for owner-only functions
- Lottery state management (OPEN/CALCULATING/CLOSED)
- Prize claiming verification
- Emergency withdrawal for owner

## Deployment Steps

### 1. Install Dependencies
```bash
npm install --save-dev hardhat @nomiclabs/hardhat-ethers ethers
npm install ethers
```

### 2. Hardhat Configuration (`hardhat.config.js`)
```javascript
require("@nomiclabs/hardhat-ethers");

module.exports = {
  solidity: "0.8.19",
  networks: {
    baseSepolia: {
      url: "https://sepolia.base.org",
      accounts: ["YOUR_PRIVATE_KEY"], // Replace with your private key
      chainId: 84532
    }
  }
};
```

