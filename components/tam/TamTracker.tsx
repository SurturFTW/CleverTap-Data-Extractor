"use client";

import { Download, Loader2, RefreshCw, Settings2, Users, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useMemo, useRef, useState } from "react";
import { fetchCount } from "@/lib/clevertap/fetch-count";
import {
    AUDIT_STATUSES,
    SALESFORCE_LABELS,
    salesforceState,
    summarise,
    tamQueries,
    type AuditEntry,
    type AuditStatus,
    type QuarterSnapshot,
} from "@/lib/clevertap/tam";
import { fmtNumber, fmtPercent, ratio } from "@/lib/utils/format";
import { runPool } from "@/lib/utils/pool";
import { usePersistentState } from "@/lib/utils/use-persistent-state";
import {
    currentQuarter,
    quarterId,
    quarterLabel,
    quarterRange,
    type Quarter,
} from "@/lib/utils/quarters";
import {
    useAccountList,
    type Account,
} from "@/lib/utils/use-saved-accounts";
import AccountDialog from "@/components/accounts/AccountDialog";
import {
    CopyTsvButton,
    Label,
    inputClass,
    td,
    th,
} from "@/components/shared/ui";

const CONCURRENCY = 3;

const key = (a: Account, q: Quarter) => `${a.id}|${quarterId(q)}`;
const name = (a: Account) => a.name || a.accountId || "Unnamed";

export default function TamTracker() {
    // Every saved account, in the order set on the Accounts page
    const { accounts, loaded, update } = useAccountList();
    const [snapshots, setSnapshots] = usePersistentState<
        Record<string, QuarterSnapshot>
    >("ct.tam.snapshots", {});
    const [audits, setAudits] = usePersistentState<Record<string, AuditEntry>>(
        "ct.tam.audits",
        {},
    );

    const [tam, setTam] = useState("");
    const [quarter, setQuarter] = useState<Quarter>(currentQuarter);
    const [editing, setEditing] = useState<Account | null>(null);
    // Each account fetches on its own: its progress, error and cancel handle are keyed by account id
    const [progress, setProgress] = useState<
        Record<string, { done: number; total: number }>
    >({});
    const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
    const controllers = useRef<Record<string, AbortController>>({});

    const tams = useMemo(
        () =>
            Array.from(
                new Set(
                    accounts
                        .map((a) => a.tam?.trim())
                        .filter(Boolean) as string[],
                ),
            ).sort(),
        [accounts],
    );
    const shown = accounts.filter((a) => !tam || a.tam?.trim() === tam);

    // Child accounts grouped under their parent account. Parents appear in the
    // order of their first account in the list; accounts without a parent go
    // last. If nobody has a parent the table stays flat.
    const groupMap = new Map<string, Account[]>();
    for (const a of shown) {
        const p = a.parent?.trim() ?? "";
        groupMap.set(p, [...(groupMap.get(p) ?? []), a]);
    }
    const groups = [
        ...[...groupMap.entries()]
            .filter(([p]) => p)
            .map(([parent, accounts]) => ({ parent, accounts })),
        ...(groupMap.has("")
            ? [{ parent: "", accounts: groupMap.get("")! }]
            : []),
    ];
    const grouped = groups.some((g) => g.parent);
    /** Table order; the Copy for Sheets export follows it */
    const ordered = groups.flatMap((g) => g.accounts);
    const parents = Array.from(
        new Set(
            accounts.map((a) => a.parent?.trim()).filter(Boolean) as string[],
        ),
    ).sort();

    /** Fetches the selected quarter for ONE account (10 count calls) and saves its numbers. */
    async function fetchAccount(acct: Account) {
        if (controllers.current[acct.id]) return; // already running
        const setError = (msg: string | null) =>
            setRowErrors((prev) => {
                const next = { ...prev };
                if (msg) next[acct.id] = msg;
                else delete next[acct.id];
                return next;
            });
        setError(null);

        const q = quarter; // the quarter shown when the button was pressed
        const range = quarterRange(q);
        if (!range) return setError(`${quarterLabel(q)} hasn't started yet.`);
        if (!acct.accountId.trim() || !acct.passcode.trim())
            return setError(
                "Missing Account ID or Passcode. Use Edit to add them.",
            );

        const creds = {
            accountId: acct.accountId.trim(),
            passcode: acct.passcode.trim(),
            region: acct.region,
        };
        const queries = tamQueries();
        const controller = new AbortController();
        controllers.current[acct.id] = controller;
        const values: Record<string, number> = {};
        let failure = "";
        const intRange = {
            from: Number(range.from.replaceAll("-", "")),
            to: Number(range.to.replaceAll("-", "")),
        };

        setProgress((prev) => ({
            ...prev,
            [acct.id]: { done: 0, total: queries.length },
        }));

        await runPool(
            queries.map(({ key: qk, query }) => async () => {
                try {
                    values[qk] = await fetchCount(
                        creds,
                        query,
                        intRange,
                        controller.signal,
                    );
                } catch (e) {
                    if (controller.signal.aborted) return;
                    failure ||= e instanceof Error ? e.message : "Failed";
                } finally {
                    setProgress((prev) =>
                        prev[acct.id]
                            ? {
                                  ...prev,
                                  [acct.id]: {
                                      ...prev[acct.id],
                                      done: prev[acct.id].done + 1,
                                  },
                              }
                            : prev,
                    );
                }
            }),
            CONCURRENCY,
            controller.signal,
        );

        if (!controller.signal.aborted) {
            // Only save when every query succeeded, so partial numbers never look final.
            if (!failure && Object.keys(values).length === queries.length) {
                setSnapshots((prev) => ({
                    ...prev,
                    [key(acct, q)]: summarise(values, range),
                }));
            } else {
                setError(failure || "Some counts could not be fetched.");
            }
        }
        delete controllers.current[acct.id];
        setProgress((prev) => {
            const next = { ...prev };
            delete next[acct.id];
            return next;
        });
    }

    function cancelAccount(acct: Account) {
        controllers.current[acct.id]?.abort();
    }

    const setAudit = (a: Account, patch: Partial<AuditEntry>) =>
        setAudits((prev) => ({
            ...prev,
            [key(a, quarter)]: {
                ...({ status: "not_started", notes: "" } as AuditEntry),
                ...prev[key(a, quarter)],
                ...patch,
            },
        }));

    const statusLabel = (s?: AuditStatus) =>
        AUDIT_STATUSES.find((x) => x.value === (s ?? "not_started"))!.label;

    const sfStateOf = (a: Account) =>
        salesforceState(snapshots[key(a, quarter)], audits[key(a, quarter)]);

    const tsv = (() => {
        const header = [
            "Parent Account",
            "Account",
            "TAM",
            "Quarter",
            "Identity Set",
            "Identity Errors",
            "Identity Error %",
            "Push Sent",
            "Push Impressions",
            "Impression %",
            "Audit status",
            "Audit notes",
            "Salesforce",
        ];
        const rows = ordered.map((a) => {
            const s = snapshots[key(a, quarter)];
            const au = audits[key(a, quarter)];
            return [
                a.parent ?? "",
                name(a),
                a.tam ?? "",
                quarterLabel(quarter),
                s?.identitySet ?? "",
                s?.identityErrors ?? "",
                s
                    ? fmtPercent(
                          ratio(
                              s.identityErrors,
                              s.identitySet + s.identityErrors,
                          ),
                      )
                    : "",
                s?.pushSent ?? "",
                s?.pushImpressions ?? "",
                s ? fmtPercent(ratio(s.pushImpressions, s.pushSent)) : "",
                statusLabel(au?.status),
                au?.notes ?? "",
                SALESFORCE_LABELS[sfStateOf(a)],
            ];
        });
        return [header, ...rows];
    })();

    const na = <span className="text-gray-400">–</span>;
    // Tighter than the shared cell styles so the whole sheet fits without sideways scrolling
    const tdc = td.replace("px-3", "px-2");
    const thc = th.replace("px-3", "px-2");

    const onSalesforce = shown.filter((a) => sfStateOf(a) === "updated");
    const range = quarterRange(quarter);

    return (
        <div className="flex flex-col gap-6">
            <div className="grid gap-4 rounded-xl border border-gray-200 bg-white p-8 shadow-md sm:grid-cols-2">
                <h2 className="flex items-center gap-3 text-xl font-semibold text-black sm:col-span-2">
                    <Users size={24} />
                    Quarterly review
                </h2>

                <Label label="Year">
                    <input
                        className={inputClass}
                        type="number"
                        min={2015}
                        max={2100}
                        value={quarter.year}
                        onChange={(e) => {
                            const year = Number(e.target.value);
                            if (year >= 2015)
                                setQuarter((q) => ({ ...q, year }));
                        }}
                    />
                </Label>
                <Label label="Quarter">
                    <select
                        className={inputClass}
                        value={quarter.q}
                        onChange={(e) =>
                            setQuarter((q) => ({
                                ...q,
                                q: Number(e.target.value) as Quarter["q"],
                            }))
                        }
                    >
                        {[1, 2, 3, 4].map((n) => (
                            <option key={n} value={n}>
                                Q{n} (
                                {
                                    [
                                        "Jan–Mar",
                                        "Apr–Jun",
                                        "Jul–Sep",
                                        "Oct–Dec",
                                    ][n - 1]
                                }
                                )
                            </option>
                        ))}
                    </select>
                </Label>
                <p className="text-sm text-gray-500 sm:col-span-2">
                    {range
                        ? `Each account's Fetch button gets ${range.from} to ${range.to}${range.partial ? " (quarter in progress, ends yesterday)" : ""}.`
                        : "This quarter hasn't started yet."}{" "}
                    The table lists every saved account in the order set on
                    the Accounts page. Results and audit notes are saved in
                    this browser for each quarter you fetch.
                </p>

                {shown.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 pt-2 sm:col-span-2">
                        <CopyTsvButton rows={tsv} />
                    </div>
                )}
            </div>

            {loaded && (
                <div className="-mb-2 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
                    <span className="flex items-center gap-3">
                        {shown.length} account{shown.length === 1 ? "" : "s"}
                        <Link
                            href="/accounts"
                            className="flex items-center gap-1.5 font-medium text-black underline-offset-2 hover:underline"
                        >
                            <Settings2 size={14} />
                            Manage accounts
                        </Link>
                        {shown.length > 0 && (
                            <span
                                className={
                                    onSalesforce.length === shown.length
                                        ? "font-medium text-green-700"
                                        : "text-gray-600"
                                }
                            >
                                Salesforce: {onSalesforce.length} of{" "}
                                {shown.length} updated
                            </span>
                        )}
                    </span>
                    {tams.length > 0 && (
                        <label className="flex items-center gap-2">
                            Show TAM
                            <select
                                className={`${inputClass} !w-auto !py-1.5 text-sm`}
                                value={tam}
                                onChange={(e) => setTam(e.target.value)}
                            >
                                <option value="">All</option>
                                {tams.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}
                </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-md">
                <table className="w-full">
                    <thead className="bg-gray-50">
                        <tr>
                            {[
                                "Account",
                                "Fetch",
                                "Identity Set",
                                "Identity Errors",
                                "Error %",
                                "Push Sent",
                                "Impressions",
                                "Impression %",
                                "Audit",
                                "Salesforce",
                                "Notes",
                            ].map((h) => (
                                <th
                                    key={h}
                                    className={`${thc} align-bottom`}
                                >
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {shown.length === 0 && (
                            <tr>
                                <td
                                    className={`${tdc} text-gray-500`}
                                    colSpan={11}
                                >
                                    {!loaded
                                        ? "Loading accounts…"
                                        : accounts.length > 0 && tam
                                          ? `No accounts for ${tam}.`
                                          : "No accounts yet. Add them on the Accounts page, then press Fetch on each row."}
                                </td>
                            </tr>
                        )}
                        {groups.map((g) => (
                            <Fragment key={g.parent || "no-parent"}>
                                {grouped && (
                                    <tr className="bg-gray-50">
                                        <td
                                            colSpan={11}
                                            className="px-3 py-2 text-sm font-semibold text-black"
                                        >
                                            {g.parent || "No parent account"}{" "}
                                            <span className="font-normal text-gray-500">
                                                · {g.accounts.length} account
                                                {g.accounts.length === 1
                                                    ? ""
                                                    : "s"}
                                            </span>
                                        </td>
                                    </tr>
                                )}
                                {g.accounts.map((a) => {
                                    const s = snapshots[key(a, quarter)];
                                    const au = audits[key(a, quarter)];
                                    return (
                                        <tr key={a.id}>
                                            <td
                                                className={`${tdc} min-w-[8rem] font-medium text-black ${grouped ? "pl-6" : ""}`}
                                            >
                                                {name(a)}
                                                {a.tam && (
                                                    <span className="block text-xs font-normal text-gray-500">
                                                        {a.tam}
                                                    </span>
                                                )}
                                                <span className="mt-0.5 flex gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setEditing(a)
                                                        }
                                                        className="text-xs font-normal text-gray-500 underline hover:text-black"
                                                    >
                                                        Edit
                                                    </button>
                                                </span>
                                            </td>
                                            <td
                                                className={`${tdc} whitespace-nowrap`}
                                            >
                                                {progress[a.id] ? (
                                                    <span className="flex items-center gap-2">
                                                        <Loader2
                                                            size={16}
                                                            className="animate-spin"
                                                        />
                                                        <span className="text-xs text-gray-600">
                                                            {
                                                                progress[a.id]
                                                                    .done
                                                            }
                                                            /
                                                            {
                                                                progress[a.id]
                                                                    .total
                                                            }
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                cancelAccount(a)
                                                            }
                                                            aria-label={`Cancel fetching ${name(a)}`}
                                                            className="text-gray-500 hover:text-red-600"
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            fetchAccount(a)
                                                        }
                                                        className="flex items-center gap-1.5 rounded-lg border-2 border-black px-3 py-1 text-sm font-medium text-black transition hover:bg-gray-50"
                                                    >
                                                        {s ? (
                                                            <RefreshCw
                                                                size={14}
                                                            />
                                                        ) : (
                                                            <Download
                                                                size={14}
                                                            />
                                                        )}
                                                        {s
                                                            ? "Refresh"
                                                            : "Fetch"}
                                                    </button>
                                                )}
                                                {rowErrors[a.id] && (
                                                    <span className="mt-1 block max-w-48 whitespace-normal text-xs text-red-600">
                                                        {rowErrors[a.id]}
                                                    </span>
                                                )}
                                            </td>
                                            <td className={tdc}>
                                                {s
                                                    ? fmtNumber(s.identitySet)
                                                    : na}
                                            </td>
                                            <td className={tdc}>
                                                {s
                                                    ? fmtNumber(
                                                          s.identityErrors,
                                                      )
                                                    : na}
                                            </td>
                                            <td className={tdc}>
                                                {s
                                                    ? fmtPercent(
                                                          ratio(
                                                              s.identityErrors,
                                                              s.identitySet +
                                                                  s.identityErrors,
                                                          ),
                                                      )
                                                    : na}
                                            </td>
                                            <td className={tdc}>
                                                {s ? fmtNumber(s.pushSent) : na}
                                            </td>
                                            <td className={tdc}>
                                                {s
                                                    ? fmtNumber(
                                                          s.pushImpressions,
                                                      )
                                                    : na}
                                            </td>
                                            <td className={tdc}>
                                                {s
                                                    ? fmtPercent(
                                                          ratio(
                                                              s.pushImpressions,
                                                              s.pushSent,
                                                          ),
                                                      )
                                                    : na}
                                            </td>
                                            <td className={tdc}>
                                                <select
                                                    className={`${inputClass} min-w-[6.5rem] !px-2 !py-1.5 !text-sm`}
                                                    value={
                                                        au?.status ??
                                                        "not_started"
                                                    }
                                                    onChange={(e) =>
                                                        setAudit(a, {
                                                            status: e.target
                                                                .value as AuditStatus,
                                                        })
                                                    }
                                                >
                                                    {AUDIT_STATUSES.map((x) => (
                                                        <option
                                                            key={x.value}
                                                            value={x.value}
                                                        >
                                                            {x.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className={tdc}>
                                                {(() => {
                                                    const st = sfStateOf(a);
                                                    return (
                                                        <label
                                                            className="flex cursor-pointer items-start gap-2"
                                                            title="Tick once Salesforce is updated for this account"
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                className="mt-0.5 h-4 w-4 accent-black"
                                                                aria-label={`Updated on Salesforce: ${name(a)}`}
                                                                checked={st === "updated"}
                                                                onChange={(e) =>
                                                                    setAudit(a, {
                                                                        salesforceAt: e.target.checked
                                                                            ? Date.now()
                                                                            : undefined,
                                                                    })
                                                                }
                                                            />
                                                            <span className="text-xs leading-tight">
                                                                <span
                                                                    className={
                                                                        st === "updated"
                                                                            ? "font-medium text-green-700"
                                                                            : "font-medium text-amber-600"
                                                                    }
                                                                >
                                                                    {SALESFORCE_LABELS[st]}
                                                                </span>
                                                                {st === "updated" && audits[key(a, quarter)]?.salesforceAt && (
                                                                    <span className="block text-gray-500">
                                                                        {new Date(
                                                                            audits[key(a, quarter)]!.salesforceAt!,
                                                                        ).toLocaleDateString(undefined, {
                                                                            day: "numeric",
                                                                            month: "short",
                                                                        })}
                                                                    </span>
                                                                )}
                                                                {st === "stale" && (
                                                                    <span className="block text-gray-500">
                                                                        refetched since
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </label>
                                                    );
                                                })()}
                                            </td>
                                            <td className={tdc}>
                                                <input
                                                    className={`${inputClass} min-w-[9rem] !px-2 !py-1.5 !text-sm`}
                                                    placeholder="Audit notes"
                                                    value={au?.notes ?? ""}
                                                    onChange={(e) =>
                                                        setAudit(a, {
                                                            notes: e.target
                                                                .value,
                                                        })
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </Fragment>
                        ))}
                    </tbody>
                </table>
            </div>

            {editing && (
                <AccountDialog
                    key={editing.id}
                    title="Edit account"
                    submitLabel="Save changes"
                    account={editing}
                    others={accounts.filter((a) => a.id !== editing.id)}
                    parents={parents}
                    onCancel={() => setEditing(null)}
                    onSave={(changes) => {
                        update(editing.id, changes);
                        setEditing(null);
                    }}
                />
            )}
        </div>
    );
}
