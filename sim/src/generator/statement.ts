
import { createRng, intBetween } from "../lib/rng";
import type {
  GenerateStatementOptions,
  Transaction,
  TransactionCategory,
} from "./types";

interface PendingTransaction {
  date: string;
  description: string;
  amountPaise: number;
  category: TransactionCategory;
  order: number;
  drainToPaise?: number;
}

const DEFAULT_MONTHS = 6;
const DEFAULT_START_DATE = "2026-06-01";
const DEFAULT_OPENING_BALANCE = 2_000_000;

function rupeesToPaise(rupees: number): number {
  return rupees * 100;
}

function parseStartDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError("startDate must use YYYY-MM-DD format");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError("startDate must be a valid calendar date");
  }

  return date;
}

function formatDate(year: number, monthIndex: number, day: number): string {
  const date = new Date(Date.UTC(year, monthIndex, day));
  return date.toISOString().slice(0, 10);
}

function randomDate(
  rng: () => number,
  year: number,
  monthIndex: number,
  minDay = 1,
  maxDay = 28,
): string {
  const lastDay = new Date(
    Date.UTC(year, monthIndex + 1, 0),
  ).getUTCDate();

  return formatDate(
    year,
    monthIndex,
    intBetween(rng, minDay, Math.min(maxDay, lastDay)),
  );
}

export function generateStatement({
  profile,
  seed,
  months = DEFAULT_MONTHS,
  startDate = DEFAULT_START_DATE,
  openingBalancePaise = DEFAULT_OPENING_BALANCE,
}: GenerateStatementOptions): Transaction[] {
  if (!Number.isSafeInteger(months) || months < 1 || months > 120) {
    throw new RangeError("months must be an integer between 1 and 120");
  }

  if (
    !Number.isSafeInteger(openingBalancePaise) ||
    openingBalancePaise < 0
  ) {
    throw new RangeError("opening balance must be a non-negative integer");
  }

  const firstDate = parseStartDate(startDate);
  const rng = createRng(seed);
  const pending: PendingTransaction[] = [];
  let order = 0;

  function add(
    date: string,
    description: string,
    amountPaise: number,
    category: TransactionCategory,
    drainToPaise?: number,
  ): void {
    pending.push({
      date,
      description,
      amountPaise,
      category,
      order: order++,
      ...(drainToPaise === undefined ? {} : { drainToPaise }),
    });
  }

  for (let month = 0; month < months; month++) {
    const monthDate = new Date(
      Date.UTC(
        firstDate.getUTCFullYear(),
        firstDate.getUTCMonth() + month,
        1,
      ),
    );

    const year = monthDate.getUTCFullYear();
    const monthIndex = monthDate.getUTCMonth();

    const date = (min = 1, max = 28) =>
      randomDate(rng, year, monthIndex, min, max);

    if (profile === "steady_salaried") {
      add(
        date(1, 5),
        "Monthly salary",
        rupeesToPaise(intBetween(rng, 45_000, 60_000)),
        "salary",
      );

      add(date(5, 10), "Monthly rent", -rupeesToPaise(12_000), "rent");

      add(
        date(),
        "Electricity and utility bill",
        -rupeesToPaise(intBetween(rng, 1_200, 2_500)),
        "utilities",
      );

      const groceryCount = intBetween(rng, 8, 12);

      for (let i = 0; i < groceryCount; i++) {
        add(
          date(),
          "Grocery purchase",
          -rupeesToPaise(intBetween(rng, 300, 2_000)),
          "groceries",
        );
      }

      const upiCount = intBetween(rng, 4, 8);

      for (let i = 0; i < upiCount; i++) {
        add(
          date(),
          "UPI transfer",
          -rupeesToPaise(intBetween(rng, 200, 3_000)),
          "upi_transfer",
        );
      }
    } else if (profile === "gig_irregular") {
      const gigCount = intBetween(rng, 6, 14);

      for (let i = 0; i < gigCount; i++) {
        add(
          date(),
          "Gig work payment",
          rupeesToPaise(intBetween(rng, 1_500, 6_000)),
          "gig_income",
        );
      }

      add(date(5, 10), "Monthly rent", -rupeesToPaise(9_000), "rent");

      add(
        date(),
        "Electricity and utility bill",
        -rupeesToPaise(intBetween(rng, 1_200, 2_500)),
        "utilities",
      );

      const groceryCount = intBetween(rng, 8, 12);

      for (let i = 0; i < groceryCount; i++) {
        add(
          date(),
          "Grocery purchase",
          -rupeesToPaise(intBetween(rng, 300, 2_000)),
          "groceries",
        );
      }

      const upiCount = intBetween(rng, 4, 8);

      for (let i = 0; i < upiCount; i++) {
        add(
          date(),
          "UPI transfer",
          -rupeesToPaise(intBetween(rng, 200, 3_000)),
          "upi_transfer",
        );
      }
    } else if (profile === "low_balance_risky") {
      add(
        date(),
        "Monthly income",
        rupeesToPaise(intBetween(rng, 22_000, 30_000)),
        "other",
      );

      add(date(5, 10), "Monthly rent", -rupeesToPaise(10_000), "rent");

      add(date(11, 15), "EMI payment", -rupeesToPaise(6_000), "emi");

      add(
        date(16, 19),
        "Electricity and utility bill",
        -rupeesToPaise(intBetween(rng, 1_200, 2_500)),
        "utilities",
      );

      const groceryCount = intBetween(rng, 8, 12);

      for (let i = 0; i < groceryCount; i++) {
        add(
          date(1, 19),
          "Essential grocery purchase",
          -rupeesToPaise(intBetween(rng, 300, 1_000)),
          "groceries",
        );
      }

      const upiCount = intBetween(rng, 4, 8);

      for (let i = 0; i < upiCount; i++) {
        add(
          date(1, 19),
          "UPI transfer",
          -rupeesToPaise(intBetween(rng, 200, 700)),
          "upi_transfer",
        );
      }

      // Bring the balance down to ₹450–₹500 when necessary.
      const lowTarget = rupeesToPaise(intBetween(rng, 450, 500));

      add(
        date(20, 20),
        "Essential expenses before payday",
        0,
        "other",
        lowTarget,
      );

      // Small daily expenses keep several closing balances below ₹500.
      for (let day = 21; day <= 25; day++) {
        add(
          date(day, day),
          "Small daily UPI purchase",
          -rupeesToPaise(intBetween(rng, 10, 25)),
          "upi_transfer",
        );
      }
    } else {
      throw new TypeError("Unknown customer profile");
    }
  }

  const transactions = pending
    .filter((item) => item.date >= startDate)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.order - b.order,
    );

  let balance = openingBalancePaise;
  const result: Transaction[] = [];

  for (const item of transactions) {
    let amount = item.amountPaise;

    if (item.drainToPaise !== undefined) {
      if (balance <= item.drainToPaise) {
        continue;
      }

      amount = item.drainToPaise - balance;
    }

    // Never allow an unaffordable debit.
    if (balance + amount < 0) {
      continue;
    }

    const nextBalance = balance + amount;

    if (
      !Number.isSafeInteger(amount) ||
      !Number.isSafeInteger(nextBalance)
    ) {
      throw new RangeError("Transaction amounts and balances must be safe integers");
    }

    balance = nextBalance;

    result.push({
      id: `txn-${String(result.length + 1).padStart(6, "0")}`,
      date: item.date,
      description: item.description,
      amountPaise: amount,
      balancePaise: balance,
      category: item.category,
    });
  }

  return result;
}
