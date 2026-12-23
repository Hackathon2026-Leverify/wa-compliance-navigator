/** Three-valued logic: a fact we do not know is never treated as false or zero. */
export type Tri = 'true' | 'false' | 'unknown';

export type FactValue = string | number | boolean | string[] | null | undefined;
export type Facts = Record<string, FactValue>;

export type Op = 'eq' | 'ne' | 'in' | 'not_in' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'contains_any' | 'known';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { fact: string; op: Op; value?: string | number | boolean | string[]; threshold?: string };

export interface TraceItem { fact: string; op: Op; expected: unknown; actual: FactValue; result: Tri; threshold?: string }
export interface ConditionResult { result: Tri; trace: TraceItem[]; missing: string[] }

export interface Exemption { label: string; condition: Condition }

export type Applicability = 'applicable' | 'not_applicable' | 'unknown';
export interface RuleEvaluation {
  applicability: Applicability;
  /** Conditions are met, but an exemption could still remove the requirement. */
  exemptionOpen: boolean;
  triggers: TraceItem[];
  blockers: TraceItem[];
  missing: string[];
  exemptionApplied: string | null;
}

export type HolidayCalendar = 'us_dc' | 'wa_state' | 'weekend_only';
/** Each authority's own verified rule. `none` means no adjustment rule has been verified. */
export type Adjust = { rule: 'next_business_day'; calendar: HolidayCalendar } | { rule: 'none' };

export type DeadlineKind = 'filing' | 'payment' | 'deposit' | 'registration' | 'renewal';
type Due = { monthsAfter: number; day: number | 'last' };

export type DeadlineSpec =
  | { type: 'period'; frequency: 'monthly' | 'quarterly' | 'annual'; basis: 'calendar' | 'fiscal'; due: Due; adjust: Adjust }
  | { type: 'installments'; basis: 'calendar' | 'fiscal'; months: number[]; day: number; adjust: Adjust }
  | { type: 'anniversary'; event: string; day: 'last'; adjust: Adjust }
  | { type: 'event_offset'; event: string; days?: number; businessDays?: number; calendar?: HolidayCalendar; adjust: Adjust }
  | { type: 'tax_year_start_offset'; months: number; days: number; adjust: Adjust }
  | { type: 'fixed_annual'; month: number; day: number; adjust: Adjust }
  | { type: 'payroll_deposit' }
  | { type: 'by_fact'; fact: string; options: Record<string, DeadlineSpec> };

export interface DeadlineRule {
  code: string;
  kind: DeadlineKind;
  spec: DeadlineSpec;
  extension?: { months: number; form: string; extendsPayment: boolean };
}

export interface Occurrence {
  kind: DeadlineKind;
  periodKey: string;
  periodLabel: string;
  periodStart: string | null;
  periodEnd: string | null;
  baseDate: string;
  dueDate: string;
  adjustmentReason: string | null;
}
export type DeadlineResult =
  | { status: 'determined'; occurrences: Occurrence[] }
  | { status: 'needs_info'; missing: string[] };

export type ThresholdLookup = (code: string) => number | null;
