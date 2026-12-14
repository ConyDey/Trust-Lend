
export type Profile =
  | "steady_salaried"
  | "gig_irregular"
  | "low_balance_risky";

export type TransactionCategory =
  | "salary"
  | "gig_income"
  | "rent"
  | "utilities"
  | "groceries"
  | "emi"
  | "upi_transfer"
  | "other";

export interface Transaction {
  id: string;
  date: string;
  description: string;
  amountPaise: number;
  balancePaise: number;
  category: TransactionCategory;
}

export interface GenerateStatementOptions {
  profile: Profile;
  seed: number;
  months?: number;
  startDate?: string;
  openingBalancePaise?: number;
}
