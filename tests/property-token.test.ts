import { describe, it, expect, beforeEach } from "vitest";

interface Property {
  name: string;
  description: string;
  maxSupply: bigint;
  totalSupply: bigint;
  owner: string;
}

interface MockContract {
  admin: string;
  paused: boolean;
  nextPropertyId: bigint;
  properties: Map<bigint, Property>;
  balances: Map<string, bigint>; // Key: `${principal}-${propertyId}`
  whitelist: Map<string, boolean>;

  isAdmin(caller: string): boolean;
  setPaused(caller: string, pause: boolean): { value: boolean } | { error: number };
  addProperty(caller: string, name: string, description: string, maxSupply: bigint, owner: string): { value: bigint } | { error: number };
  mint(caller: string, propertyId: bigint, recipient: string, amount: bigint): { value: boolean } | { error: number };
  burn(caller: string, propertyId: bigint, amount: bigint): { value: boolean } | { error: number };
  transfer(caller: string, propertyId: bigint, recipient: string, amount: bigint): { value: boolean } | { error: number };
  updateWhitelist(caller: string, user: string, allowed: boolean): { value: boolean } | { error: number };
  getBalance(account: string, propertyId: bigint): bigint;
  getProperty(propertyId: bigint): Property | undefined;
}

const mockContract: MockContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  nextPropertyId: 1n,
  properties: new Map<bigint, Property>(),
  balances: new Map<string, bigint>(),
  whitelist: new Map<string, boolean>(),

  isAdmin(caller: string) {
    return caller === this.admin;
  },

  setPaused(caller: string, pause: boolean) {
    if (!this.isAdmin(caller)) return { error: 100 };
    this.paused = pause;
    return { value: pause };
  },

  addProperty(caller: string, name: string, description: string, maxSupply: bigint, owner: string) {
    if (!this.isAdmin(caller)) return { error: 100 };
    if (maxSupply <= 0n) return { error: 109 };
    const propertyId = this.nextPropertyId;
    if (this.properties.has(propertyId)) return { error: 108 };
    this.properties.set(propertyId, {
      name,
      description,
      maxSupply,
      totalSupply: 0n,
      owner,
    });
    this.nextPropertyId += 1n;
    return { value: propertyId };
  },

  mint(caller: string, propertyId: bigint, recipient: string, amount: bigint) {
    if (!this.isAdmin(caller)) return { error: 100 };
    if (amount <= 0n) return { error: 109 };
    const prop = this.properties.get(propertyId);
    if (!prop) return { error: 102 };
    const newSupply = prop.totalSupply + amount;
    if (newSupply > prop.maxSupply) return { error: 103 };
    prop.totalSupply = newSupply;
    const key = `${recipient}-${propertyId}`;
    this.balances.set(key, (this.balances.get(key) || 0n) + amount);
    return { value: true };
  },

  burn(caller: string, propertyId: bigint, amount: bigint) {
    if (this.paused) return { error: 104 };
    if (amount <= 0n) return { error: 109 };
    const prop = this.properties.get(propertyId);
    if (!prop) return { error: 102 };
    const key = `${caller}-${propertyId}`;
    const balance = this.balances.get(key) || 0n;
    if (balance < amount) return { error: 101 };
    this.balances.set(key, balance - amount);
    prop.totalSupply -= amount;
    return { value: true };
  },

  transfer(caller: string, propertyId: bigint, recipient: string, amount: bigint) {
    if (this.paused) return { error: 104 };
    if (amount <= 0n) return { error: 109 };
    if (!(this.whitelist.get(recipient) ?? false)) return { error: 106 };
    const prop = this.properties.get(propertyId);
    if (!prop) return { error: 102 };
    const senderKey = `${caller}-${propertyId}`;
    const senderBalance = this.balances.get(senderKey) || 0n;
    if (senderBalance < amount) return { error: 101 };
    this.balances.set(senderKey, senderBalance - amount);
    const recipKey = `${recipient}-${propertyId}`;
    this.balances.set(recipKey, (this.balances.get(recipKey) || 0n) + amount);
    return { value: true };
  },

  updateWhitelist(caller: string, user: string, allowed: boolean) {
    if (!this.isAdmin(caller)) return { error: 100 };
    this.whitelist.set(user, allowed);
    return { value: true };
  },

  getBalance(account: string, propertyId: bigint): bigint {
    const key = `${account}-${propertyId}`;
    return this.balances.get(key) || 0n;
  },

  getProperty(propertyId: bigint): Property | undefined {
    return this.properties.get(propertyId);
  },
};

describe("Property Token Contract", () => {
  beforeEach(() => {
    mockContract.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.paused = false;
    mockContract.nextPropertyId = 1n;
    mockContract.properties = new Map();
    mockContract.balances = new Map();
    mockContract.whitelist = new Map();
  });

  it("should add a new property when called by admin", () => {
    const result = mockContract.addProperty(
      mockContract.admin,
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    expect(result).toEqual({ value: 1n });
    const prop = mockContract.getProperty(1n);
    expect(prop?.name).toBe("Office Building");
    expect(prop?.maxSupply).toBe(1000000n);
    expect(prop?.totalSupply).toBe(0n);
  });

  it("should prevent non-admin from adding property", () => {
    const result = mockContract.addProperty(
      "ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP",
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    expect(result).toEqual({ error: 100 });
  });

  it("should mint shares for a property", () => {
    mockContract.addProperty(
      mockContract.admin,
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    const result = mockContract.mint(mockContract.admin, 1n, "ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 500000n);
    expect(result).toEqual({ value: true });
    expect(mockContract.getBalance("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n)).toBe(500000n);
    const prop = mockContract.getProperty(1n);
    expect(prop?.totalSupply).toBe(500000n);
  });

  it("should prevent minting over max supply", () => {
    mockContract.addProperty(
      mockContract.admin,
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    const result = mockContract.mint(mockContract.admin, 1n, "ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 2000000n);
    expect(result).toEqual({ error: 103 });
  });

  it("should transfer shares to whitelisted recipient", () => {
    mockContract.addProperty(
      mockContract.admin,
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    mockContract.mint(mockContract.admin, 1n, "ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 500000n);
    mockContract.updateWhitelist(mockContract.admin, "ST4JTJN1P79B1G7MRB6DCKPDTJFZAPX3AHTB1ARJ5", true);
    const result = mockContract.transfer("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n, "ST4JTJN1P79B1G7MRB6DCKPDTJFZAPX3AHTB1ARJ5", 200000n);
    expect(result).toEqual({ value: true });
    expect(mockContract.getBalance("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n)).toBe(300000n);
    expect(mockContract.getBalance("ST4JTJN1P79B1G7MRB6DCKPDTJFZAPX3AHTB1ARJ5", 1n)).toBe(200000n);
  });

  it("should prevent transfer to non-whitelisted recipient", () => {
    mockContract.addProperty(
      mockContract.admin,
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    mockContract.mint(mockContract.admin, 1n, "ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 500000n);
    const result = mockContract.transfer("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n, "ST4JTJN1P79B1G7MRB6DCKPDTJFZAPX3AHTB1ARJ5", 200000n);
    expect(result).toEqual({ error: 106 });
  });

  it("should burn shares", () => {
    mockContract.addProperty(
      mockContract.admin,
      "Office Building",
      "Downtown commercial property",
      1000000n,
      "ST2CY5V39NHDP5P0TP4KSYK3CMJ852NDFC92P44P4"
    );
    mockContract.mint(mockContract.admin, 1n, "ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 500000n);
    const result = mockContract.burn("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n, 100000n);
    expect(result).toEqual({ value: true });
    expect(mockContract.getBalance("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n)).toBe(400000n);
    const prop = mockContract.getProperty(1n);
    expect(prop?.totalSupply).toBe(400000n);
  });

  it("should not allow operations when paused", () => {
    mockContract.setPaused(mockContract.admin, true);
    const result = mockContract.transfer("ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP", 1n, "ST4JTJN1P79B1G7MRB6DCKPDTJFZAPX3AHTB1ARJ5", 200000n);
    expect(result).toEqual({ error: 104 });
  });
});