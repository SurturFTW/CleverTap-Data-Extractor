import { identityQueries } from "./identity-queries";
import { pushQueries } from "./push-queries";
import type { Keyed } from "./types";

/** What the TAM tracker stores per account per quarter. */
export type QuarterSnapshot = {
  fetchedAt: number;
  /** Date range actually queried (YYYY-MM-DD) */
  from: string;
  to: string;
  identitySet: number;
  identityErrors: number;
  pushSent: number;
  pushImpressions: number;
};

export type AuditStatus = "not_started" | "in_progress" | "done";

export const AUDIT_STATUSES: { value: AuditStatus; label: string }[] = [
  { value: "not_started", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
];

export type AuditEntry = {
  status: AuditStatus;
  notes: string;
  /** When (ms) this account's numbers were marked as updated on Salesforce */
  salesforceAt?: number;
};

/**
 * Whether Salesforce has been updated for this account and quarter:
 *  - pending: not marked as updated yet
 *  - updated: marked as updated
 *  - stale:   marked as updated, but the numbers were fetched again here since
 *
 * A fetch isn't needed to update Salesforce: the numbers can come from the
 * Push Impressions and Identity Errors pages. The fetch time only matters to
 * flag a row as stale when newer numbers have shown up after it was ticked.
 */
export type SalesforceState = "pending" | "updated" | "stale";

export function salesforceState(
  snapshot: QuarterSnapshot | undefined,
  audit: AuditEntry | undefined,
): SalesforceState {
  if (!audit?.salesforceAt) return "pending";
  return snapshot && audit.salesforceAt < snapshot.fetchedAt ? "stale" : "updated";
}

export const SALESFORCE_LABELS: Record<SalesforceState, string> = {
  pending: "Pending",
  updated: "Updated",
  stale: "Out of date",
};

/** Total-only push queries plus all identity queries: 10 count calls per account. */
export function tamQueries(): Keyed[] {
  return [...identityQueries(), ...pushQueries("TOTAL")];
}

export function summarise(
  values: Record<string, number>,
  range: { from: string; to: string },
): QuarterSnapshot {
  let identitySet = 0;
  let identityErrors = 0;
  for (const [key, v] of Object.entries(values)) {
    if (key.startsWith("Identity Set")) identitySet += v;
    else if (key.startsWith("Identity Error")) identityErrors += v;
  }
  return {
    fetchedAt: Date.now(),
    ...range,
    identitySet,
    identityErrors,
    pushSent: values.totalSent ?? 0,
    pushImpressions: values.totalImpressions ?? 0,
  };
}
