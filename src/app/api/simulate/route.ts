import { NextRequest, NextResponse } from 'next/server';
import { simulateBase64Transaction } from '@/lib/solana-onchain';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { transaction?: string };
    const tx = (body.transaction ?? '').trim();
    if (!tx) {
      return NextResponse.json(
        { error: 'Missing base64 transaction payload.' },
        { status: 400 }
      );
    }

    const sim = await simulateBase64Transaction(tx);
    return NextResponse.json(sim);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Solana RPC transaction simulation failed.',
      },
      { status: 500 }
    );
  }
}
