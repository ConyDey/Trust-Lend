import { generateStatement } from "../src/generator/statement";
import { describe, expect, it } from "vitest";
import { createRng, intBetween } from "../src/lib/rng";

describe("random number generator", () => {
  it("produces the same sequence for the same seed", () => {
    const first = createRng(101);
    const second = createRng(101);

    const firstSequence = Array.from({ length: 10 }, () => first());
    const secondSequence = Array.from({ length: 10 }, () => second());

    expect(firstSequence).toEqual(secondSequence);
  });

  it("produces different sequences for different seeds", () => {
    const first = createRng(101);
    const second = createRng(202);

    const firstSequence = Array.from({ length: 10 }, () => first());
    const secondSequence = Array.from({ length: 10 }, () => second());

    expect(firstSequence).not.toEqual(secondSequence);
  });

  it("always produces numbers between 0 and 1", () => {
    const rng = createRng(101);

    for (let i = 0; i < 100; i++) {
      const value = rng();

      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("generates integers within the inclusive range", () => {
    const rng = createRng(101);

    for (let i = 0; i < 100; i++) {
      const value = intBetween(rng, 10, 20);

      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(10);
      expect(value).toBeLessThanOrEqual(20);
    }
  });

  it("returns the same value when minimum and maximum are equal", () => {
    const rng = createRng(101);

    expect(intBetween(rng, 500, 500)).toBe(500);
  });

  it("rejects an invalid range", () => {
    const rng = createRng(101);

    expect(() => intBetween(rng, 20, 10)).toThrow(RangeError);
  });
});

describe("bank statement generator", () => {
  const profiles = [
    "steady_salaried",
    "gig_irregular",
    "low_balance_risky",
  ] as const;

  it("produces identical statements for the same seed", () => {
    const options = { profile: "steady_salaried" as const, seed: 101 };
    expect(generateStatement(options)).toEqual(generateStatement(options));
  });

  it("produces different statements for different seeds", () => {
    const first = generateStatement({ profile: "steady_salaried", seed: 101 });
    const second = generateStatement({ profile: "steady_salaried", seed: 202 });
    expect(first).not.toEqual(second);
  });

  it("uses integer amounts and never produces negative balances", () => {
    for (const profile of profiles) {
      const transactions = generateStatement({ profile, seed: 101 });

      for (const transaction of transactions) {
        expect(Number.isSafeInteger(transaction.amountPaise)).toBe(true);
        expect(Number.isSafeInteger(transaction.balancePaise)).toBe(true);
        expect(transaction.balancePaise).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("calculates every running balance correctly", () => {
    for (const profile of profiles) {
      const transactions = generateStatement({ profile, seed: 101 });
      let previousBalance = 2_000_000;

      for (const transaction of transactions) {
        expect(transaction.balancePaise).toBe(
          previousBalance + transaction.amountPaise,
        );
        previousBalance = transaction.balancePaise;
      }
    }
  });

  it("generates exactly six monthly salary credits", () => {
    const transactions = generateStatement({
      profile: "steady_salaried",
      seed: 101,
    });

    const salaries = transactions.filter(
      (t) => t.category === "salary" && t.amountPaise > 0,
    );

    expect(salaries).toHaveLength(6);
  });

  it("generates at least five low-balance transactions", () => {
    const transactions = generateStatement({
      profile: "low_balance_risky",
      seed: 101,
    });

    const lowBalances = transactions.filter(
      (t) => t.balancePaise <= 50_000,
    );

    expect(lowBalances.length).toBeGreaterThanOrEqual(5);
  });

  it("returns transactions in chronological order", () => {
    const transactions = generateStatement({
      profile: "gig_irregular",
      seed: 101,
    });

    const dates = transactions.map((t) => t.date);
    expect(dates).toEqual([...dates].sort());
  });
});

describe("statement stress checks", () => {
  const profiles = [
    "steady_salaried",
    "gig_irregular",
    "low_balance_risky",
  ] as const;

  it("maintains correct balances across multiple seeds", () => {
    for (const seed of [1, 2, 3, 42, 101, 202, 999, 123456]) {
      for (const profile of profiles) {
        const transactions = generateStatement({ profile, seed });
        let balance = 2_000_000;

        for (const transaction of transactions) {
          expect(Number.isSafeInteger(transaction.amountPaise)).toBe(true);
          expect(Number.isSafeInteger(transaction.balancePaise)).toBe(true);

          expect(transaction.balancePaise).toBe(
            balance + transaction.amountPaise,
          );

          expect(transaction.balancePaise).toBeGreaterThanOrEqual(0);

          balance = transaction.balancePaise;
        }
      }
    }
  });

  it("maintains the low-balance requirement across multiple seeds", () => {
    for (const seed of [1, 2, 3, 42, 101, 202, 999, 123456]) {
      const transactions = generateStatement({
        profile: "low_balance_risky",
        seed,
      });

      const lowBalanceCount = transactions.filter(
        (transaction) => transaction.balancePaise <= 50_000,
      ).length;

      expect(lowBalanceCount).toBeGreaterThanOrEqual(5);
    }
  });
});