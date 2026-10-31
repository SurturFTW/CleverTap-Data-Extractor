"use client";

import { useEffect, useId, useState } from "react";
import { Save } from "lucide-react";
import type { Account } from "@/lib/utils/use-saved-accounts";
import {
    Label,
    PrimaryButton,
    RegionSelect,
    SecondaryButton,
    inputClass,
} from "@/components/shared/ui";
import ParentSelect from "./ParentSelect";

/**
 * Edit one account's details without touching the account picked in the form.
 * Nothing is saved until "Save changes"; Cancel, Escape and clicking outside
 * discard the edits.
 */
export default function EditAccountDialog({
    account,
    parents,
    onSave,
    onCancel,
}: {
    account: Account;
    parents: string[];
    onSave: (changes: Partial<Account>) => void;
    onCancel: () => void;
}) {
    const [draft, setDraft] = useState({
        parent: account.parent ?? "",
        name: account.name,
        accountId: account.accountId,
        passcode: account.passcode,
        region: account.region,
        tam: account.tam ?? "",
    });
    const titleId = useId();
    const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
        setDraft((d) => ({ ...d, [k]: v }));
    const canSave = draft.accountId.trim() !== "";

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onCancel();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onCancel]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onCancel();
            }}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!canSave) return;
                    onSave({
                        parent: draft.parent.trim(),
                        name: draft.name.trim(),
                        accountId: draft.accountId.trim(),
                        passcode: draft.passcode.trim(),
                        region: draft.region,
                        tam: draft.tam.trim(),
                    });
                }}
            >
                <h2 id={titleId} className="text-lg font-bold text-black">
                    Edit account
                </h2>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Label label="Parent Account (optional)">
                        <ParentSelect
                            value={draft.parent}
                            parents={parents}
                            onChange={(v) => set("parent", v)}
                        />
                    </Label>
                    <Label label="Name (optional)">
                        <input
                            className={inputClass}
                            value={draft.name}
                            onChange={(e) => set("name", e.target.value)}
                            autoFocus
                        />
                    </Label>
                    <Label label="Account ID">
                        <input
                            className={inputClass}
                            value={draft.accountId}
                            onChange={(e) => set("accountId", e.target.value)}
                            autoComplete="off"
                            aria-invalid={!canSave}
                        />
                    </Label>
                    <Label label="Passcode">
                        <input
                            className={inputClass}
                            type="password"
                            value={draft.passcode}
                            onChange={(e) => set("passcode", e.target.value)}
                            autoComplete="off"
                        />
                    </Label>
                    <Label label="Region">
                        <RegionSelect
                            value={draft.region}
                            onChange={(r) => set("region", r)}
                        />
                    </Label>
                    <Label label="TAM (optional)">
                        <input
                            className={inputClass}
                            value={draft.tam}
                            onChange={(e) => set("tam", e.target.value)}
                            placeholder="Name of TAM"
                        />
                    </Label>
                </div>

                {!canSave && (
                    <p className="mt-3 text-sm text-red-600">
                        Account ID can&apos;t be empty.
                    </p>
                )}

                <div className="mt-6 flex justify-end gap-3">
                    <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
                    <PrimaryButton type="submit" disabled={!canSave}>
                        <Save size={18} />
                        Save changes
                    </PrimaryButton>
                </div>
            </form>
        </div>
    );
}
