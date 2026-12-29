import AccountsManager from "@/components/accounts/AccountsManager";
import ToolPage from "@/components/shared/ToolPage";

export const metadata = { title: "Accounts · CleverPort" };

export default function Page() {
  return (
    <ToolPage
      width="wide"
      title="Accounts"
      subtitle="Add, edit and reorder the CleverTap accounts used across CleverPort"
    >
      <AccountsManager />
    </ToolPage>
  );
}
