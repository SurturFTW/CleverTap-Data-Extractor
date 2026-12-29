import TamTracker from "@/components/tam/TamTracker";
import ToolPage from "@/components/shared/ToolPage";

export const metadata = {
  title: "TAM Tracker · CleverPort",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <ToolPage
      width="wide"
      title="TAM Tracker"
      subtitle="Quarterly audit, identity error and push impression health for each TAM's accounts"
    >
      <TamTracker />
    </ToolPage>
  );
}
