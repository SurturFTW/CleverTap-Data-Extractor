import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: "CleverPort",
    description: "Fetch CleverTap data via API",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        // Browser extensions and page-zoom tools add attributes (e.g. style="zoom:1")
        // to <html>/<body> before React hydrates; ignore those, on these two elements only.
        <html
            lang="en"
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
            suppressHydrationWarning
        >
            <body className="flex min-h-full flex-col" suppressHydrationWarning>
                <Analytics />
                <Header />
                <main className="flex-1 px-6 py-10">{children}</main>
                <Footer />
            </body>
        </html>
    );
}
