import type { Metadata } from 'next';
import './globals.css';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
    title: 'RepScore Agent',
    description: 'Measure and improve how AI assistants recommend your company.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={cn("dark h-full antialiased", "font-sans", geist.variable)}>
            <body className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
                <div className="mx-auto max-w-6xl px-6 py-8">
                    <header className="mb-10 flex items-center justify-between">
                        <a href="/" className="flex items-center gap-2 hover:opacity-90">
                            <span className="inline-block size-3 rounded-sm bg-[var(--accent)] shadow-[0_0_24px_var(--accent)]" />
                            <span className="font-semibold tracking-tight">RepScore</span>
                            <span className="text-[var(--muted)]">/ agent</span>
                        </a>
                        <span className="text-xs text-[var(--muted)]">Apify Hackathon · MVP</span>
                    </header>
                    {children}
                </div>
            </body>
        </html>
    );
}
