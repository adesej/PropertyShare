# PropertyShare

A blockchain-powered real estate investment platform that enables small investors to purchase tokenized shares of commercial properties and earn rental income, with transparent ownership and transactions recorded on-chain.

---

## Overview

PropertyShare consists of four main smart contracts that form a decentralized, transparent, and accessible ecosystem for real estate investment:

1. **Property Token Contract** – Manages tokenized shares of commercial properties.
2. **Rental Income Distribution Contract** – Automatically distributes rental income to token holders.
3. **Ownership Registry Contract** – Tracks and verifies property ownership and token assignments.
4. **Governance Voting Contract** – Allows token holders to vote on property management decisions.

---

## Features

- **Tokenized property shares** enabling fractional ownership of commercial real estate  
- **Automated rental income distribution** to investors based on token holdings  
- **Transparent ownership records** stored on-chain for trust and auditability  
- **Decentralized governance** for property management decisions (e.g., lease terms, renovations)  
- **Secure token trading** with anti-fraud measures  
- **Low entry barriers** for small investors to participate in real estate markets  

---

## Smart Contracts

### Property Token Contract
- Mints tokenized shares representing ownership in a specific commercial property
- Manages token transfers and trading restrictions (e.g., compliance with regulations)
- Tracks total supply and individual balances

### Rental Income Distribution Contract
- Collects rental payments from property tenants (via oracle or manual input)
- Automatically distributes income proportionally to token holders
- Logs all payouts for transparency

### Ownership Registry Contract
- Records property details (e.g., address, valuation) and links to tokenized shares
- Verifies ownership transfers and prevents unauthorized changes
- Provides public query functions for ownership transparency

### Governance Voting Contract
- Enables token holders to propose and vote on property management decisions
- Uses token-weighted voting to ensure fair representation
- Executes approved proposals (e.g., approving new leases or maintenance budgets)

---

## Installation

1. Install [Clarinet CLI](https://docs.hiro.so/clarinet/getting-started)
2. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/propertyshare.git
   ```
3. Run tests:
    ```bash
    clarinet test
    ```
4. Deploy contracts:
    ```bash
    clarinet deploy
    ```

## Usage

Each smart contract is designed to operate independently but integrates with others to create a seamless real estate investment experience. Refer to individual contract documentation for function calls, parameters, and usage examples.

## License

MIT License

