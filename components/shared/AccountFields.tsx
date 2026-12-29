"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Settings2 } from "lucide-react";
import {
  NO_ACCOUNT,
  useAccountList,
  type Account,
} from "@/lib/utils/use-saved-accounts";
import { Label, inputClass } from "./ui";

/**
 * Which saved account a tool page is working with. Accounts themselves are
 * added, edited, deleted and reordered on the Accounts page; pages only pick one.
 */
export function useSelectedAccount() {
  const list = useAccountList();
  const [selectedId, setSelectedId] = useState("");
  const current: Account =
    list.accounts.find((a) => a.id === selectedId) ?? list.accounts[0] ?? NO_ACCOUNT;
  return { ...list, current, setSelectedId };
}

/** How an account is named in a dropdown: "Parent › Name", or just the name. */
export const accountLabel = (a: Account, i: number) =>
  `${a.parent?.trim() ? `${a.parent.trim()} › ` : ""}${a.name.trim() || a.accountId || `Account ${i + 1}`}`;

export default function AccountFields({
  accounts,
  current,
  loaded,
  setSelectedId,
}: ReturnType<typeof useSelectedAccount>) {
  // Don't flash "no accounts" while the saved list is still being read
  if (!loaded) return <div className="sm:col-span-2" aria-hidden style={{ minHeight: 76 }} />;

  if (accounts.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-4 sm:col-span-2">
        <p className="text-sm text-gray-700">
          No saved accounts yet. Add the CleverTap accounts you work with once, then pick one here.
        </p>
        <Link
          href="/accounts"
          className="flex items-center gap-2 rounded-xl border-2 border-black px-4 py-2 text-sm font-medium text-black transition hover:bg-white"
        >
          <Plus size={16} />
          Add an account
        </Link>
      </div>
    );
  }

  const details = [
    current.accountId,
    current.region,
    current.tam?.trim() && `TAM ${current.tam.trim()}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <Label label="Account">
        <select
          className={inputClass}
          value={current.id}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {accounts.map((a, i) => (
            <option key={a.id} value={a.id}>
              {accountLabel(a, i)}
            </option>
          ))}
        </select>
      </Label>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
        <span>
          <span className="font-mono text-xs">{details.join(" · ")}</span>
          {!current.passcode.trim() && (
            <span className="ml-2 text-red-600">· passcode missing</span>
          )}
        </span>
        <Link
          href="/accounts"
          className="flex items-center gap-1.5 font-medium text-black underline-offset-2 hover:underline"
        >
          <Settings2 size={14} />
          Manage accounts
        </Link>
      </div>
    </div>
  );
}
