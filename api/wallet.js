const SOLANA_RPCS = [
  process.env.VITE_SOLANA_RPC,
  'https://solana-rpc.publicnode.com',
  'https://api.mainnet-beta.solana.com',
].filter(Boolean);

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

// Priority liquid Solana mints so whale/trader vaults with 100s of dust accounts never clip real holdings
const PRIORITY_MINTS = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'So11111111111111111111111111111111111111112',  // WSOL
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',  // JUP
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', // RAY
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', // BONK
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', // WIF
  '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr', // POPCAT
  '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv', // PENGU
  'MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5',  // MEW
  '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN', // TRUMP
  '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump', // FARTCOIN
  'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', // PYTH
  'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',  // JTO
  'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',  // ORCA
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',  // mSOL
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', // JitoSOL
]);

async function rpcCall(url, method, params, timeoutMs = 5500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'YuzuTerminal/2.7' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: ctrl.signal,
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.result ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const address = String(req.query?.address || '').trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    return res.status(400).json({ ok: false, error: 'Invalid Solana wallet address.' });
  }

  try {
    let solLamports = null;
    let rawAccounts = [];
    let rawSigs = [];

    for (const rpc of SOLANA_RPCS) {
      const [bal, spl, spl22, sigs] = await Promise.all([
        solLamports == null ? rpcCall(rpc, 'getBalance', [address]) : Promise.resolve(null),
        !rawAccounts.length ? rpcCall(rpc, 'getTokenAccountsByOwner', [address, { programId: TOKEN_PROGRAM }, { encoding: 'jsonParsed' }]) : Promise.resolve(null),
        !rawAccounts.length ? rpcCall(rpc, 'getTokenAccountsByOwner', [address, { programId: TOKEN_2022_PROGRAM }, { encoding: 'jsonParsed' }]) : Promise.resolve(null),
        !rawSigs.length ? rpcCall(rpc, 'getSignaturesForAddress', [address, { limit: 12 }]) : Promise.resolve(null),
      ]);
      if (bal && typeof bal.value === 'number') solLamports = bal.value;
      if (Array.isArray(spl?.value) || Array.isArray(spl22?.value)) {
        rawAccounts = [...(spl?.value || []), ...(spl22?.value || [])];
      }
      if (Array.isArray(sigs) && sigs.length) rawSigs = sigs;
      if (solLamports != null && rawAccounts.length) break;
    }

    const byMint = new Map();
    for (const acc of rawAccounts) {
      const info = acc?.account?.data?.parsed?.info;
      const mint = info?.mint;
      const uiAmount = Number(info?.tokenAmount?.uiAmount || 0);
      const decimals = Number(info?.tokenAmount?.decimals || 0);
      if (!mint || !(uiAmount > 0) || decimals === 0) continue;
      byMint.set(mint, (byMint.get(mint) || 0) + uiAmount);
    }

    const sortedTokens = [...byMint.entries()]
      .map(([mint, amount]) => ({ mint, amount, prio: PRIORITY_MINTS.has(mint) ? 1 : 0 }))
      .sort((a, b) => (b.prio !== a.prio ? b.prio - a.prio : b.amount - a.amount))
      .slice(0, 75)
      .map(({ mint, amount }) => ({ mint, amount }));

    const recentTxs = rawSigs.slice(0, 12).map((s) => ({
      signature: s.signature,
      slot: s.slot || 0,
      blockTime: s.blockTime ? s.blockTime * 1000 : null,
      ok: !s.err,
      memo: s.memo ? String(s.memo).slice(0, 48) : null,
      solscanUrl: `https://solscan.io/tx/${s.signature}`,
    }));

    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=40');
    return res.status(200).json({
      ok: true,
      address,
      sol: solLamports != null ? solLamports / 1e9 : 0,
      tokens: sortedTokens,
      recentTxs,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err?.message || 'Wallet RPC error') });
  }
}
