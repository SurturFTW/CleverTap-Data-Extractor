import PageTitle from "./PageTitle";

/**
 * Shared frame for every tool page, so they all have the same width, title
 * size and spacing. Change the width here, not per page.
 */
export default function ToolPage({
  title,
  subtitle,
  width = "default",
  children,
}: {
  title: string;
  subtitle: string;
  /** "wide" is for pages built around a big table, so it fits without sideways scrolling */
  width?: "default" | "wide";
  children: React.ReactNode;
}) {
  return (
    <div className={`mx-auto w-full ${width === "wide" ? "max-w-7xl" : "max-w-5xl"}`}>
      <PageTitle title={title} subtitle={subtitle} />
      {children}
    </div>
  );
}
