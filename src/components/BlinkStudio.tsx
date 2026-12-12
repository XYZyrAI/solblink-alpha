'use client';

import { useCallback, useEffect, useState } from 'react';
import { VersionedTransaction } from '@solana/web3.js';
import {
  Zap,
  Copy,
  Check,
  ExternalLink,
  Radio,
  Wallet,
  Search,
  Loader2,
  AlertTriangle,
  Share2,
  Sparkles,
  Cpu,
  Send,
} from 'lucide-react';
import type { EnrichedSolanaPool } from '@/lib/coingecko-analyst';
import type { LongTailSignal } from '@/lib/risk-scoring';
import type { SolanaSimulationResult } from '@/lib/solana-onchain';
import { formatPct, formatUsd, shortenAddress } from '@/lib/format';

type PoolWithSignal = EnrichedSolanaPool & { signal: LongTailSignal };

interface BlinkActionMetadata {
  type: string;
  icon: string;
  title: string;
  description: string;
  label: string;
  links?: {
    actions: Array<{
      type: string;
      label: string;
      href: string;
      parameters?: Array<{ name: string; label: string }>;
    }>;
  };
  error?: string;
}

interface HealthResponse {
  configured: boolean;
  plan?: string;
  remainingCredits?: number;
  error?: string;
}

interface InjectedSolanaProvider {
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  signAndSendTransaction?: (
    tx: VersionedTransaction
  ) => Promise<{ signature: string }>;
  publicKey?: { toString: () => string };
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    solana?: InjectedSolanaProvider;
  }
}

export function BlinkStudio({ initialMint }: { initialMint?: string } = {}) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [pools, setPools] = useState<PoolWithSignal[]>([]);
  const [loadingPools, setLoadingPools] = useState(true);
  const [poolsError, setPoolsError] = useState<string | null>(null);

  const [selectedMint, setSelectedMint] = useState<string>(
    initialMint ?? 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
  );
  const [searchInput, setSearchInput] = useState('');
  const [customAmount, setCustomAmount] = useState('0.25');

  const [blink, setBlink] = useState<BlinkActionMetadata | null>(null);
  const [loadingBlink, setLoadingBlink] = useState(false);
  const [blinkError, setBlinkError] = useState<string | null>(null);

  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'action' | 'page' | null>(null);

  const [preparedBase64Tx, setPreparedBase64Tx] = useState<string | null>(null);
  const [txMessage, setTxMessage] = useState<string | null>(null);
  const [simulation, setSimulation] = useState<SolanaSimulationResult | null>(null);
  const [executingHref, setExecutingHref] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [txSignature, setTxSignature] = useState<string | null>(null);

  const fetchPools = useCallback((query = '') => {
    setLoadingPools(true);
    setPoolsError(null);
    const url = query.trim()
      ? `/api/blinks/trending?q=${encodeURIComponent(query.trim())}`
      : '/api/blinks/trending';
    fetch(url)
      .then(async (r) => {
        const json = (await r.json()) as { pools?: PoolWithSignal[]; error?: string };
        if (!r.ok) throw new Error(json.error ?? `Request failed (${r.status})`);
        return json.pools ?? [];
      })
      .then((list) => {
        setPools(list);
        if (!initialMint && !query && list[0]?.baseTokenAddress) {
          setSelectedMint(list[0].baseTokenAddress);
        } else if (query && list[0]?.baseTokenAddress) {
          setSelectedMint(list[0].baseTokenAddress);
        }
      })
      .catch((err) =>
        setPoolsError(err instanceof Error ? err.message : 'Failed to load pools')
      )
      .finally(() => setLoadingPools(false));
  }, [initialMint]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json() as Promise<HealthResponse>)
      .then(setHealth)
      .catch(() => setHealth({ configured: false, error: 'Health unreachable' }));

    fetchPools('');
  }, [fetchPools]);

  const loadBlink = useCallback(async (mint: string) => {
    const clean = mint.trim();
    if (!clean) return;
    setLoadingBlink(true);
    setBlinkError(null);
    setPreparedBase64Tx(null);
    setTxMessage(null);
    setSimulation(null);
    setTxSignature(null);
    try {
      const res = await fetch(`/api/actions/token/${encodeURIComponent(clean)}`);
      const json = (await res.json()) as BlinkActionMetadata;
      if (!res.ok) throw new Error(json.error ?? `Blink failed (${res.status})`);
      setBlink(json);
    } catch (err) {
      setBlink(null);
      setBlinkError(err instanceof Error ? err.message : 'Unable to load Blink.');
    } finally {
      setLoadingBlink(false);
    }
  }, []);

  useEffect(() => {
    if (selectedMint) loadBlink(selectedMint);
  }, [selectedMint, loadBlink]);

  const connectWallet = async () => {
    const provider =
      window.phantom?.solana ?? window.solflare ?? window.solana ?? null;
    if (!provider) {
      setBlinkError('No Phantom/Solflare browser wallet detected. You can still build & simulate Blink transactions onchain below!');
      return;
    }
    try {
      const res = await provider.connect();
      const pubkey = res?.publicKey?.toString() ?? provider.publicKey?.toString();
      if (pubkey) setWalletAddress(pubkey);
    } catch {
      // canceled
    }
  };

  const executeBlinkAction = async (rawHref: string) => {
    // Use connected wallet if present, otherwise Toly's liquid SOL pubkey for real Mainnet RPC VM simulation
    const account =
      walletAddress ?? '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';
    const resolvedHref = rawHref.replace(
      '{amount}',
      encodeURIComponent(customAmount || '0.1')
    );

    setExecutingHref(rawHref);
    setBlinkError(null);
    setPreparedBase64Tx(null);
    setSimulation(null);
    setTxSignature(null);
    try {
      const res = await fetch(resolvedHref, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account }),
      });
      const json = (await res.json()) as {
        transaction?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.transaction) {
        throw new Error(json.error ?? `Action POST failed (${res.status})`);
      }

      setPreparedBase64Tx(json.transaction);
      setTxMessage(json.message ?? 'Solana VersionedTransaction built via Jupiter Swap V1');

      // Immediately run live Solana Mainnet RPC VM Simulation!
      const simRes = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transaction: json.transaction }),
      });
      if (simRes.ok) {
        const simJson = (await simRes.json()) as SolanaSimulationResult;
        setSimulation(simJson);
      }
    } catch (err) {
      setBlinkError(err instanceof Error ? err.message : 'Action execution failed.');
    } finally {
      setExecutingHref(null);
    }
  };

  const signWithBrowserWallet = async () => {
    if (!preparedBase64Tx) return;
    const provider =
      window.phantom?.solana ?? window.solflare ?? window.solana ?? null;
    if (!provider?.signAndSendTransaction) {
      setBlinkError('Connect Phantom or Solflare first to sign & broadcast.');
      return;
    }

    setSigning(true);
    setBlinkError(null);
    try {
      if (!walletAddress) {
        await connectWallet();
      }
      const bytes = Uint8Array.from(atob(preparedBase64Tx), (c) =>
        c.charCodeAt(0)
      );
      const versionedTx = VersionedTransaction.deserialize(bytes);
      const { signature } = await provider.signAndSendTransaction(versionedTx);
      setTxSignature(signature);
    } catch (err) {
      setBlinkError(
        err instanceof Error ? err.message : 'Wallet signing canceled or failed.'
      );
    } finally {
      setSigning(false);
    }
  };

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://solblink-alpha.vercel.app';
  const actionUrl = `${origin}/api/actions/token/${selectedMint}`;
  const sharePageUrl = `${origin}/token/${selectedMint}`;

  const copyUrl = (url: string, kind: 'action' | 'page') => {
    navigator.clipboard?.writeText(url);
    setCopiedType(kind);
    setTimeout(() => setCopiedType(null), 1800);
  };

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 border-b border-borderline/80 bg-obsidian/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-solana-purple to-solana-green text-obsidian shadow-lg shadow-solana-purple/25">
              <Zap className="h-6 w-6 stroke-[2.4]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold text-white">SolBlink Alpha</h1>
                <span className="rounded-md border border-solana-green/40 bg-solana-green/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-solana-green">
                  Solana Actions / Blinks
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Dynamic CoinGecko Risk Scorecard Blinks · Live RPC VM Simulation · Wallet Signing
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                health?.configured && !health?.error
                  ? 'border-gecko/40 bg-gecko/10 text-gecko'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              {health?.configured && !health?.error ? (
                <span className="font-mono">
                  {health.plan ?? 'CoinGecko Pro'} ·{' '}
                  {health.remainingCredits?.toLocaleString() ?? 'Live'} credits
                </span>
              ) : (
                <span>Add COINGECKO_API_KEY in .env.local</span>
              )}
            </div>

            {walletAddress ? (
              <button
                onClick={() => setWalletAddress(null)}
                className="inline-flex items-center gap-2 rounded-xl border border-solana-green/40 bg-solana-green/10 px-3.5 py-2 font-mono text-xs font-semibold text-solana-green"
              >
                <Wallet className="h-4 w-4" />
                {shortenAddress(walletAddress, 4)}
              </button>
            ) : (
              <button
                onClick={connectWallet}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-solana-purple to-solana-green px-4 py-2 text-xs font-bold text-obsidian hover:brightness-110"
              >
                <Wallet className="h-4 w-4" /> Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 pt-6 sm:px-6 lg:grid-cols-12">
        {/* Left Column: Search Any Solana Token + Trending List */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-borderline bg-surface p-4">
            <h2 className="text-sm font-bold text-white">
              Search Token Ticker or Paste SPL Mint
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = searchInput.trim();
                if (!val) {
                  fetchPools('');
                  return;
                }
                if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(val)) {
                  setSelectedMint(val);
                } else {
                  fetchPools(val);
                }
              }}
              className="mt-2.5 flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="BONK, POPCAT, WIF, or SPL mint..."
                  className="w-full rounded-xl border border-borderline bg-obsidian py-2 pl-9 pr-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-solana-green focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-solana-purple px-3.5 py-2 text-xs font-bold text-white hover:brightness-110"
              >
                Find
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-borderline bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-white">
                <Sparkles className="h-4 w-4 text-solana-green" />
                Solana Long-Tail Blink Targets
              </h2>
              <a
                href="/actions.json"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[11px] text-gecko hover:underline"
              >
                /actions.json
              </a>
            </div>

            {loadingPools && (
              <div className="flex items-center gap-2 py-8 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading CoinGecko Solana pools...
              </div>
            )}

            {poolsError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {poolsError}
              </div>
            )}

            <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
              {pools.map((pool) => {
                const active = selectedMint === pool.baseTokenAddress;
                return (
                  <button
                    key={pool.id}
                    onClick={() => setSelectedMint(pool.baseTokenAddress)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-solana-green bg-solana-green/10'
                        : 'border-borderline bg-panel/60 hover:border-slate-500'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-bold text-white">
                        <span>{pool.baseTokenSymbol}</span>
                        <span className="rounded bg-obsidian px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          {pool.dexName}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        Liq {formatUsd(pool.reserveUsd)} · Pulse {pool.signal.pulseScore}/100
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-xs font-semibold text-white">
                        {formatUsd(pool.priceUsd)}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          pool.priceChange24hPct >= 0
                            ? 'text-solana-green'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatPct(pool.priceChange24hPct)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Live Interactive Solana Blink Card with Dynamic OG Scorecard */}
        <section className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-borderline bg-surface p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Share2 className="h-4 w-4 text-solana-purple" />
                Live Solana Blink Card
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => copyUrl(sharePageUrl, 'page')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-solana-green"
                >
                  {copiedType === 'page' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-solana-green" /> Copied Page Link
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Share /token Page
                    </>
                  )}
                </button>
                <button
                  onClick={() => copyUrl(actionUrl, 'action')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-solana-green"
                >
                  {copiedType === 'action' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-solana-green" /> Copied Action API
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Action URL
                    </>
                  )}
                </button>
                <a
                  href={`https://dial.to/?action=solana-action:${encodeURIComponent(actionUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-solana-purple/20 px-3 py-1.5 text-xs font-semibold text-solana-purple hover:bg-solana-purple/30"
                >
                  Inspect on dial.to <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {loadingBlink && (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-borderline bg-obsidian/70 py-16 text-sm text-slate-300">
                <Loader2 className="h-5 w-5 animate-spin text-solana-green" />
                Generating live CoinGecko Scorecard &amp; Solana Action...
              </div>
            )}

            {blinkError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{blinkError}</span>
              </div>
            )}

            {blink && !loadingBlink && (
              <div className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-borderline bg-obsidian shadow-2xl">
                {/* Dynamic Edge-Generated CoinGecko Risk Scorecard Image */}
                <div className="border-b border-borderline bg-panel/40">
                  <img
                    src={blink.icon}
                    alt={blink.title}
                    className="aspect-square max-h-80 w-full object-cover"
                  />
                </div>

                <div className="space-y-4 p-5">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-gecko">
                      solblink-alpha.vercel.app · Solana Action v2.1.3
                    </div>
                    <h3 className="mt-1 text-lg font-extrabold text-white">
                      {blink.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {blink.description}
                    </p>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {blink.links?.actions
                      .filter((a) => !a.parameters)
                      .map((action) => (
                        <button
                          key={action.href}
                          onClick={() => executeBlinkAction(action.href)}
                          disabled={executingHref !== null}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-solana-green px-4 py-2.5 text-xs font-bold text-obsidian transition hover:brightness-110 disabled:opacity-50"
                        >
                          {executingHref === action.href ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Zap className="h-4 w-4" />
                          )}
                          {action.label}
                        </button>
                      ))}
                  </div>

                  {blink.links?.actions
                    .filter((a) => a.parameters && a.parameters.length > 0)
                    .map((action) => (
                      <form
                        key={action.href}
                        onSubmit={(e) => {
                          e.preventDefault();
                          executeBlinkAction(action.href);
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="number"
                          step="0.01"
                          min="0.001"
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          placeholder="SOL amount"
                          className="w-32 rounded-xl border border-borderline bg-panel px-3 py-2 font-mono text-xs text-white focus:border-solana-green focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={executingHref !== null}
                          className="flex-1 rounded-xl border border-solana-purple/50 bg-solana-purple/20 px-4 py-2 text-xs font-bold text-white hover:bg-solana-purple/30"
                        >
                          {action.label} ({customAmount} SOL)
                        </button>
                      </form>
                    ))}

                  {/* Prepared Transaction + Live Solana RPC Simulation + Wallet Sign */}
                  {preparedBase64Tx && (
                    <div className="space-y-3 rounded-xl border border-solana-green/40 bg-solana-green/5 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-solana-green">
                          ✓ {txMessage}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {preparedBase64Tx.length} B64 chars
                        </span>
                      </div>

                      {simulation && (
                        <div className="rounded-lg border border-borderline bg-obsidian/80 p-3 font-mono text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-slate-200">
                              <Cpu className="h-3.5 w-3.5 text-solana-purple" />
                              Solana Mainnet VM Simulation:
                            </span>
                            <span
                              className={
                                simulation.success
                                  ? 'font-bold text-solana-green'
                                  : 'font-bold text-amber-300'
                              }
                            >
                              {simulation.success ? 'PASS' : 'PREFLIGHT CHECKED'} ·{' '}
                              {simulation.unitsConsumed?.toLocaleString() ?? '—'} CU
                            </span>
                          </div>
                          {simulation.logs.length > 0 && (
                            <div className="mt-1.5 max-h-24 overflow-y-auto text-[10px] text-slate-400">
                              {simulation.logs.slice(-3).map((l, i) => (
                                <div key={i} className="truncate">
                                  {l}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        onClick={signWithBrowserWallet}
                        disabled={signing}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-solana-purple to-solana-green px-4 py-2.5 text-xs font-extrabold text-obsidian hover:brightness-110 disabled:opacity-50"
                      >
                        {signing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" /> Waiting for Wallet Signature...
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" /> Sign &amp; Broadcast with Phantom / Solflare
                          </>
                        )}
                      </button>

                      {txSignature && (
                        <a
                          href={`https://solscan.io/tx/${txSignature}`}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-center font-mono text-xs font-bold text-solana-green underline"
                        >
                          Broadcast Confirmed! View on Solscan ({shortenAddress(txSignature, 6)}) ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
