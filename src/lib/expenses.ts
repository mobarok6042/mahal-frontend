import { z } from "zod";

/** Expense categories. The keys must match the API's list. */
export const EXPENSE_CATEGORY_OPTIONS = [
  { value: "rent", label: "Rent" },
  { value: "salaries", label: "Salaries" },
  { value: "utilities", label: "Utilities" },
  { value: "transport", label: "Transport" },
  { value: "repairs", label: "Repairs" },
  { value: "other", label: "Other" },
] as const;

const CATEGORY_VALUES: readonly string[] = EXPENSE_CATEGORY_OPTIONS.map((option) => option.value);

export const expenseFormSchema = z.object({
  title: z.string().trim().min(1, "Enter what the expense was for.").max(120, "Title must be 120 characters or fewer."),
  category: z.string().refine((value) => CATEGORY_VALUES.includes(value), "Choose a category."),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount with up to 2 decimal places.")
    .refine((value) => Number(value) > 0, "Amount must be more than zero."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date."),
  note: z.string().trim().max(300, "Note must be 300 characters or fewer."),
});

export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;

export type ExpenseRecord = {
  id: string;
  title: string;
  category: string;
  amountMinor: number;
  businessDate: string;
  note: string | null;
  createdAt: string;
};

type ApiError = { code?: string; message?: string; fields?: Record<string, string[]> };

export type CreateExpenseResult =
  | { ok: true; expense: ExpenseRecord }
  | { ok: false; status: number; error: ApiError };

export function categoryLabel(value: string): string {
  return EXPENSE_CATEGORY_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

/** The business's latest expenses, newest first. Throws if the request fails. */
export async function fetchExpenses(): Promise<ExpenseRecord[]> {
  const res = await fetch("/api/business/expenses", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load expenses (${res.status})`);
  const body = (await res.json()) as { data: { expenses: ExpenseRecord[] } };
  return body.data.expenses;
}

/** Saves one expense. */
export async function createExpense(values: ExpenseFormValues): Promise<CreateExpenseResult> {
  const res = await fetch("/api/business/expenses", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(values),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: { expense: ExpenseRecord }; error?: ApiError };
  if (res.ok && body.data) return { ok: true, expense: body.data.expense };
  return { ok: false, status: res.status, error: body.error ?? {} };
}
