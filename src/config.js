// ============================================================
//  EDIT THIS FILE TO CONFIGURE YOUR SOLANA TOKEN
//  Buy links, live price, DexScreener chart, and wallet balance
//  all update automatically from here.
// ============================================================

export const TOKEN = {
  name: 'YUZUAI',
  ticker: 'YUZUAI',
  tagline: 'The cutest girl on Solana.',

  // Live Solana token mint address (CA)
  contractAddress: import.meta.env?.VITE_TOKEN_CA || '7SvRWypbsMGjQ9PeacoDVhbCHVG5fgiza83TtKyepump',

  totalSupply: 1_000_000_000,
  buyTax: 0,
  sellTax: 0,

  links: {
    twitter: 'https://x.com/girl_yuzu_',
    telegram: 'https://t.me/girl_yuzuai',
  },

  rpc: import.meta.env?.VITE_SOLANA_RPC || 'https://api.mainnet-beta.solana.com',

  tokenomics: [
    { label: 'Liquidity pool (burned)', pct: 85, color: '#FF8BCB' },
    { label: 'Community & creators', pct: 10, color: '#A66BFF' },
    { label: 'CEX & marketing', pct: 5, color: '#72E7FF' },
  ],

  // Dark goth/streetwear VRoid model (Darkness_Shibu)
  // Optimized HD build (lossless textures, ~13.5MB) + lite build for phones / extension (~8.8MB)
  modelUrl: '/models/darkness_shibu_hd.vrm',
  modelUrlLite: '/models/darkness_shibu_m.vrm',
};
