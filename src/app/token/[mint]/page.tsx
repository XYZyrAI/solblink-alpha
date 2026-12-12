import type { Metadata } from 'next';
import { BlinkStudio } from '@/components/BlinkStudio';

export async function generateMetadata(context: {
  params: Promise<{ mint: string }>;
}): Promise<Metadata> {
  const { mint } = await context.params;
  const short = `${mint.slice(0, 6)}...${mint.slice(-4)}`;
  return {
    title: `SolBlink Alpha · Swap ${short} (CoinGecko Analyst Risk Card)`,
    description:
      'Inspect live CoinGecko Analyst price, liquidity, GT Trust Score, and Top-10 Holder concentration before swapping on Solana.',
    openGraph: {
      title: `SolBlink Alpha · ${short}`,
      description: 'Live Solana Blink enriched by CoinGecko Analyst API & Jupiter Swap V1.',
      images: [`/api/og/${encodeURIComponent(mint)}`],
    },
    twitter: {
      card: 'summary_large_image',
      title: `SolBlink Alpha · ${short}`,
      images: [`/api/og/${encodeURIComponent(mint)}`],
    },
  };
}

export default async function TokenBlinkPage(context: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await context.params;
  return <BlinkStudio initialMint={mint} />;
}
