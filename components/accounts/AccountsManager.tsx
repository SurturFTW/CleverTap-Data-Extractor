"use client";

import { Fragment, useMemo, useState } from "react";
import {
    ChevronDown,
    ChevronUp,
    Eye,
    EyeOff,
    GripVertical,
    Pencil,
    Plus,
    Trash2,
} from "lucide-react";
import {
    blankAccount,
    useAccountList,
    type Account,
} from "@/lib/utils/use-saved-accounts";
import { PrimaryButton, SecondaryButton, td, th } from "@/components/shared/ui";
import AccountDialog from "./AccountDialog";

/** Compact icon button for the table rows (the 46px form buttons are too big here). */
function IconButton({
    label,
    disabled,
    onClick,
    children,
}: {
    label: string;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
            className="grid h-8 w-8 place-items-center rounded-lg border border-gray-300 text-gray-700 transition hover:border-black hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-gray-300 disabled:hover:bg-transparent"
        >
            {children}
        </button>
    );
}

const label = (a: Account) => a.name.trim() || a.accountId;

export default function AccountsManager() {
    const { accounts, loaded, add, update, remove, move, reorder } =
        useAccountList();
    // Which dialog is open: adding a new account, or editing an existing one
    const [dialog, setDialog] = useState<
        { mode: "add" } | { mode: "edit"; id: string } | null
    >(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    // Passcodes stay hidden until asked for, and are hidden again on reload: this is
    // plain view state and is never saved.
    const [showAll, setShowAll] = useState(false);
    const [revealed, setRevealed] = useState<Set<string>>(new Set());
    const [dragId, setDragId] = useState<string | null>(null);
    const [overId, setOverId] = useState<string | null>(null);

    const parents = useMemo(
        () =>
            Array.from(
                new Set(
                    accounts
                        .map((a) => a.parent?.trim())
                        .filter(Boolean) as string[],
                ),
            ).sort(),
        [accounts],
    );
    const editing =
        dialog?.mode === "edit"
            ? accounts.find((a) => a.id === dialog.id)
            : undefined;

    if (!loaded) return null; // saved list still being read; avoids flashing the empty state

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-6 shadow-md">
                <div>
                    <h2 className="text-xl font-semibold text-black">
                        Saved accounts
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                        {accounts.length === 0
                            ? "No accounts yet."
                            : `${accounts.length} account${accounts.length === 1 ? "" : "s"}. This order is used by the account pickers and the TAM tracker.`}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {accounts.length > 0 && (
                        <SecondaryButton
                            onClick={() => {
                                setShowAll((v) => !v);
                                setRevealed(new Set()); // "show/hide all" starts everything from the same state
                            }}
                        >
                            {showAll ? <EyeOff size={18} /> : <Eye size={18} />}
                            {showAll ? "Hide passcodes" : "Show passcodes"}
                        </SecondaryButton>
                    )}
                    <PrimaryButton onClick={() => setDialog({ mode: "add" })}>
                        <Plus size={18} />
                        Add account
                    </PrimaryButton>
                </div>
            </div>

            {accounts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
                    Add your first CleverTap account to start using the tools.
                </div>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-md">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th
                                    className={`${th} w-10`}
                                    aria-label="Drag to reorder"
                                />
                                <th className={`${th} w-10`}>#</th>
                                {[
                                    "Name",
                                    "Parent",
                                    "Account ID",
                                    "Region",
                                    "TAM",
                                    "Passcode",
                                ].map((h) => (
                                    <th
                                        key={h}
                                        className={`${th} whitespace-nowrap`}
                                    >
                                        {h}
                                    </th>
                                ))}
                                <th className={`${th} text-right`}>Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {accounts.map((a, i) => (
                                <Fragment key={a.id}>
                                    <tr
                                        onDragOver={(e) => {
                                            if (!dragId) return;
                                            e.preventDefault(); // allow dropping here
                                            if (overId !== a.id)
                                                setOverId(a.id);
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            if (dragId) reorder(dragId, a.id);
                                            setDragId(null);
                                            setOverId(null);
                                        }}
                                        className={
                                            dragId === a.id
                                                ? "opacity-40"
                                                : dragId && overId === a.id
                                                  ? "bg-gray-100 shadow-[inset_0_2px_0_0_#000]"
                                                  : undefined
                                        }
                                    >
                                        <td className={td}>
                                            <span
                                                draggable
                                                aria-hidden
                                                title="Drag to reorder"
                                                onDragStart={(e) => {
                                                    e.dataTransfer.effectAllowed =
                                                        "move";
                                                    e.dataTransfer.setData(
                                                        "text/plain",
                                                        a.id,
                                                    );
                                                    const row =
                                                        e.currentTarget.closest(
                                                            "tr",
                                                        );
                                                    if (row)
                                                        e.dataTransfer.setDragImage(
                                                            row,
                                                            16,
                                                            16,
                                                        );
                                                    setDragId(a.id);
                                                }}
                                                onDragEnd={() => {
                                                    setDragId(null);
                                                    setOverId(null);
                                                }}
                                                className="grid h-8 w-6 cursor-grab place-items-center text-gray-400 hover:text-black active:cursor-grabbing"
                                            >
                                                <GripVertical size={18} />
                                            </span>
                                        </td>
                                        <td className={`${td} text-gray-500`}>
                                            {i + 1}
                                        </td>
                                        <td
                                            className={`${td} whitespace-nowrap font-medium text-black`}
                                        >
                                            {a.name.trim() || (
                                                <span className="font-normal text-gray-400">
                                                    –
                                                </span>
                                            )}
                                        </td>
                                        <td
                                            className={`${td} whitespace-nowrap`}
                                        >
                                            {a.parent?.trim() || (
                                                <span className="text-gray-400">
                                                    –
                                                </span>
                                            )}
                                        </td>
                                        <td
                                            className={`${td} whitespace-nowrap font-mono text-xs`}
                                        >
                                            {a.accountId}
                                        </td>
                                        <td
                                            className={`${td} whitespace-nowrap`}
                                        >
                                            {a.region}
                                        </td>
                                        <td
                                            className={`${td} whitespace-nowrap`}
                                        >
                                            {a.tam?.trim() || (
                                                <span className="text-gray-400">
                                                    –
                                                </span>
                                            )}
                                        </td>
                                        <td className={td}>
                                            {a.passcode.trim() ? (
                                                <span className="flex items-center gap-2">
                                                    {showAll !==
                                                    revealed.has(a.id) ? (
                                                        <span className="max-w-[16rem] break-all font-mono text-xs text-black">
                                                            {a.passcode}
                                                        </span>
                                                    ) : (
                                                        <span className="tracking-widest text-gray-500">
                                                            ••••••
                                                        </span>
                                                    )}
                                                    <IconButton
                                                        label={`${showAll !== revealed.has(a.id) ? "Hide" : "Show"} passcode for ${label(a)}`}
                                                        onClick={() =>
                                                            setRevealed(
                                                                (prev) => {
                                                                    const next =
                                                                        new Set(
                                                                            prev,
                                                                        );
                                                                    if (
                                                                        next.has(
                                                                            a.id,
                                                                        )
                                                                    )
                                                                        next.delete(
                                                                            a.id,
                                                                        );
                                                                    else
                                                                        next.add(
                                                                            a.id,
                                                                        );
                                                                    return next;
                                                                },
                                                            )
                                                        }
                                                    >
                                                        {showAll !==
                                                        revealed.has(a.id) ? (
                                                            <EyeOff size={15} />
                                                        ) : (
                                                            <Eye size={15} />
                                                        )}
                                                    </IconButton>
                                                </span>
                                            ) : (
                                                <span className="text-red-600">
                                                    Missing
                                                </span>
                                            )}
                                        </td>
                                        <td className={td}>
                                            <div className="flex justify-end gap-1.5">
                                                <IconButton
                                                    label={`Move ${label(a)} up`}
                                                    disabled={i === 0}
                                                    onClick={() =>
                                                        move(a.id, -1)
                                                    }
                                                >
                                                    <ChevronUp size={16} />
                                                </IconButton>
                                                <IconButton
                                                    label={`Move ${label(a)} down`}
                                                    disabled={
                                                        i ===
                                                        accounts.length - 1
                                                    }
                                                    onClick={() =>
                                                        move(a.id, 1)
                                                    }
                                                >
                                                    <ChevronDown size={16} />
                                                </IconButton>
                                                <IconButton
                                                    label={`Edit ${label(a)}`}
                                                    onClick={() =>
                                                        setDialog({
                                                            mode: "edit",
                                                            id: a.id,
                                                        })
                                                    }
                                                >
                                                    <Pencil size={15} />
                                                </IconButton>
                                                <IconButton
                                                    label={`Delete ${label(a)}`}
                                                    onClick={() =>
                                                        setConfirmDeleteId(a.id)
                                                    }
                                                >
                                                    <Trash2 size={15} />
                                                </IconButton>
                                            </div>
                                        </td>
                                    </tr>
                                    {confirmDeleteId === a.id && (
                                        <tr className="bg-red-50">
                                            <td
                                                colSpan={9}
                                                className="px-3 py-3 text-sm text-red-800"
                                            >
                                                <span className="flex flex-wrap items-center gap-3">
                                                    <span>
                                                        Delete{" "}
                                                        <span className="font-semibold">
                                                            {label(a)}
                                                        </span>
                                                        ? Its passcode is
                                                        removed from this
                                                        browser, and it leaves
                                                        every picker and the TAM
                                                        tracker.
                                                    </span>
                                                    <span className="ml-auto flex gap-2">
                                                        <SecondaryButton
                                                            onClick={() =>
                                                                setConfirmDeleteId(
                                                                    null,
                                                                )
                                                            }
                                                        >
                                                            Cancel
                                                        </SecondaryButton>
                                                        <SecondaryButton
                                                            onClick={() => {
                                                                remove(a.id);
                                                                setConfirmDeleteId(
                                                                    null,
                                                                );
                                                            }}
                                                        >
                                                            <Trash2 size={18} />
                                                            Yes, delete
                                                        </SecondaryButton>
                                                    </span>
                                                </span>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <p className="text-sm text-gray-500">
                Drag a row by its handle, or use the arrows, to change the
                order. Accounts and passcodes are stored only in this browser.
            </p>

            {dialog?.mode === "add" && (
                <AccountDialog
                    title="Add account"
                    submitLabel="Add account"
                    account={blankAccount()}
                    others={accounts}
                    parents={parents}
                    onCancel={() => setDialog(null)}
                    onSave={(changes) => {
                        add(changes);
                        setDialog(null);
                    }}
                />
            )}
            {editing && (
                <AccountDialog
                    key={editing.id}
                    title="Edit account"
                    submitLabel="Save changes"
                    account={editing}
                    others={accounts.filter((a) => a.id !== editing.id)}
                    parents={parents}
                    onCancel={() => setDialog(null)}
                    onSave={(changes) => {
                        update(editing.id, changes);
                        setDialog(null);
                    }}
                />
            )}
        </div>
    );
}
