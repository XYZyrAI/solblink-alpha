import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SolBlink Alpha — Solana Blinks for Long-Tail Tokens (CoinGecko Analyst)',
  description:
    'Generate and execute shareable Solana Actions (Blinks) enriched with live CoinGecko Analyst price, liquidity, and GT Trust Score.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-obsidian text-slate-100 antialiased selection:bg-solana-green/25 selection:text-solana-green">
        {children}
      </body>
    </html>
  );
}
