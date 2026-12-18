import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from '@clerk/nextjs';
import "./globals.css";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: "VisioScript — AI Video Script Generator & Auto-Editing Studio",
    description: "Turn a topic idea into a fully voiced, captioned, and edited video automatically. VisioScript is the fastest way to scale YouTube and short-form content without a production team.",
    keywords: "AI video script generator, automated video production, AI voiceover tool, auto caption generator, faceless YouTube channel tool, AI video editor, VisioScript",
    authors: [{ name: "Aurion Stack", url: "https://aurionstack.dev" }],
    metadataBase: new URL("https://visioscript.aurionstack.dev"),
    openGraph: {
        type: "website",
        url: "https://visioscript.aurionstack.dev",
        title: "VisioScript — Script to Screen, Automatically",
        description: "Write a topic. Get a fully voiced, captioned, edited video. VisioScript handles the entire AI production pipeline — no editing suite required.",
        siteName: "VisioScript by Aurion Stack",
        images: [{ url: "https://aurionstack.dev/aurionstack-logo.webp", alt: "VisioScript AI Video Studio" }],
    },
    twitter: {
        card: "summary_large_image",
        title: "VisioScript — Script to Screen, Automatically",
        description: "Write a topic. Get a fully produced video. AI scripting, voiceover, captions, and editing — all on autopilot.",
        images: ["https://aurionstack.dev/aurionstack-logo.webp"],
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <ClerkProvider>
            <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
                <body
                    className={`${geistSans.variable} ${geistMono.variable} antialiased`}
                >
                    {children}
                </body>
            </html>
        </ClerkProvider>
    );
}
