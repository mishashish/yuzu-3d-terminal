<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: public, max-age=20');

$pairs = [
    ['okx' => 'SOL-USDT',  'cg' => 'solana',                  'sym' => 'SOLUSDT'],
    ['okx' => 'BTC-USDT',  'cg' => 'bitcoin',                 'sym' => 'BTCUSDT'],
    ['okx' => 'ETH-USDT',  'cg' => 'ethereum',                'sym' => 'ETHUSDT'],
    ['okx' => 'WIF-USDT',  'cg' => 'dogwifcoin',              'sym' => 'WIFUSDT'],
    ['okx' => 'BONK-USDT', 'cg' => 'bonk',                    'sym' => 'BONKUSDT'],
    ['okx' => 'JUP-USDT',  'cg' => 'jupiter-exchange-solana', 'sym' => 'JUPUSDT'],
];

// 1. Parallel OKX spot fetch via curl_multi
$mh = curl_multi_init();
$handles = [];
foreach ($pairs as $idx => $p) {
    $ch = curl_init('https://www.okx.com/api/v5/market/ticker?instId=' . urlencode($p['okx']));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 5,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_USERAGENT => 'YuzuTerminal/2.7',
    ]);
    curl_multi_add_handle($mh, $ch);
    $handles[$idx] = $ch;
}

$running = null;
do {
    curl_multi_exec($mh, $running);
    if ($running > 0) curl_multi_select($mh, 0.2);
} while ($running > 0);

$valid = [];
foreach ($handles as $idx => $ch) {
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $body = curl_multi_getcontent($ch);
    curl_multi_remove_handle($mh, $ch);
    curl_close($ch);

    if ($code === 200 && $body) {
        $j = json_decode($body, true);
        $d = $j['data'][0] ?? null;
        if ($d && isset($d['last'])) {
            $last = floatval($d['last']);
            $open = floatval($d['open24h'] ?? 0);
            $pct = $open > 0 ? (($last - $open) / $open) * 100.0 : 0.0;
            $valid[] = [
                'symbol' => $pairs[$idx]['sym'],
                'lastPrice' => (string)$last,
                'priceChangePercent' => number_format($pct, 2, '.', ''),
            ];
        }
    }
}
curl_multi_close($mh);

if (count($valid) >= 3) {
    echo json_encode($valid);
    exit;
}

// 2. Fallback: CoinGecko
$ids = implode(',', array_column($pairs, 'cg'));
$ch = curl_init('https://api.coingecko.com/api/v3/simple/price?ids=' . urlencode($ids) . '&vs_currencies=usd&include_24hr_change=true');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 6,
    CURLOPT_HTTPHEADER => ['Accept: application/json'],
    CURLOPT_USERAGENT => 'YuzuTerminal/2.7',
]);
$resp = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($code === 200 && $resp) {
    $j = json_decode($resp, true);
    $out = [];
    foreach ($pairs as $p) {
        $cg = $p['cg'];
        if (isset($j[$cg]['usd'])) {
            $out[] = [
                'symbol' => $p['sym'],
                'lastPrice' => (string)$j[$cg]['usd'],
                'priceChangePercent' => number_format(floatval($j[$cg]['usd_24h_change'] ?? 0), 2, '.', ''),
            ];
        }
    }
    if (count($out) > 0) {
        echo json_encode($out);
        exit;
    }
}

http_response_code(502);
echo json_encode(['error' => 'Crypto feed temporarily unavailable']);
