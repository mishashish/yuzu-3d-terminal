<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$address = isset($_GET['address']) ? trim((string)$_GET['address']) : '';
if (!preg_match('/^[1-9A-HJ-NP-Za-km-z]{32,44}$/', $address)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid Solana wallet address.']);
    exit;
}

$localKeysFile = dirname(__DIR__, 2) . '/secret-keys.php';
if (is_file($localKeysFile)) {
    @include_once $localKeysFile;
}

$rpcs = array_values(array_filter([
    defined('HELIUS_RPC_URL') ? constant('HELIUS_RPC_URL') : null,
    getenv('VITE_SOLANA_RPC') ?: null,
    'https://solana-rpc.publicnode.com',
    'https://api.mainnet-beta.solana.com',
]));

$priorityMints = array_flip([
    'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    'So11111111111111111111111111111111111111112',
    'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr',
    '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv',
    'MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5',
    '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
    '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump',
    'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
    'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
    'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
    'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
]);

function multiRpc($rpcUrl, $calls) {
    $mh = curl_multi_init();
    $handles = [];
    foreach ($calls as $key => $payload) {
        $ch = curl_init($rpcUrl);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode(['jsonrpc' => '2.0', 'id' => 1, 'method' => $payload[0], 'params' => $payload[1]]),
            CURLOPT_TIMEOUT => 6,
            CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_USERAGENT => 'YuzuTerminal/2.7',
        ]);
        curl_multi_add_handle($mh, $ch);
        $handles[$key] = $ch;
    }
    $running = null;
    do {
        curl_multi_exec($mh, $running);
        if ($running > 0) curl_multi_select($mh, 0.2);
    } while ($running > 0);

    $out = [];
    foreach ($handles as $key => $ch) {
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $body = curl_multi_getcontent($ch);
        curl_multi_remove_handle($mh, $ch);
        curl_close($ch);
        if ($code === 200 && $body) {
            $j = json_decode($body, true);
            $out[$key] = $j['result'] ?? null;
        } else {
            $out[$key] = null;
        }
    }
    curl_multi_close($mh);
    return $out;
}

$solLamports = null;
$rawAccounts = [];
$rawSigs = [];

foreach ($rpcs as $rpc) {
    $calls = [];
    if ($solLamports === null) $calls['bal'] = ['getBalance', [$address]];
    if (empty($rawAccounts)) {
        $calls['spl'] = ['getTokenAccountsByOwner', [$address, ['programId' => 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'], ['encoding' => 'jsonParsed']]];
        $calls['spl22'] = ['getTokenAccountsByOwner', [$address, ['programId' => 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'], ['encoding' => 'jsonParsed']]];
    }
    if (empty($rawSigs)) $calls['sigs'] = ['getSignaturesForAddress', [$address, ['limit' => 12]]];

    if (empty($calls)) break;
    $res = multiRpc($rpc, $calls);

    if (isset($res['bal']['value']) && is_numeric($res['bal']['value'])) {
        $solLamports = floatval($res['bal']['value']);
    }
    $v1 = isset($res['spl']['value']) && is_array($res['spl']['value']) ? $res['spl']['value'] : [];
    $v2 = isset($res['spl22']['value']) && is_array($res['spl22']['value']) ? $res['spl22']['value'] : [];
    if (!empty($v1) || !empty($v2)) {
        $rawAccounts = array_merge($v1, $v2);
    }
    if (isset($res['sigs']) && is_array($res['sigs']) && !empty($res['sigs'])) {
        $rawSigs = $res['sigs'];
    }
    if ($solLamports !== null && !empty($rawAccounts)) break;
}

$byMint = [];
foreach ($rawAccounts as $acc) {
    $info = $acc['account']['data']['parsed']['info'] ?? null;
    if (!$info) continue;
    $mint = $info['mint'] ?? '';
    $amt = floatval($info['tokenAmount']['uiAmount'] ?? 0);
    $dec = intval($info['tokenAmount']['decimals'] ?? 0);
    if ($mint === '' || $amt <= 0 || $dec === 0) continue;
    $byMint[$mint] = ($byMint[$mint] ?? 0.0) + $amt;
}

$items = [];
foreach ($byMint as $mint => $amt) {
    $items[] = [
        'mint' => $mint,
        'amount' => $amt,
        'prio' => isset($priorityMints[$mint]) ? 1 : 0,
    ];
}
usort($items, function ($a, $b) {
    if ($b['prio'] !== $a['prio']) return $b['prio'] - $a['prio'];
    return $b['amount'] <=> $a['amount'];
});
$items = array_slice($items, 0, 75);
$tokens = array_map(function ($x) {
    return ['mint' => $x['mint'], 'amount' => $x['amount']];
}, $items);

$recentTxs = [];
foreach (array_slice($rawSigs, 0, 12) as $s) {
    $sig = $s['signature'] ?? '';
    if ($sig === '') continue;
    $recentTxs[] = [
        'signature' => $sig,
        'slot' => intval($s['slot'] ?? 0),
        'blockTime' => isset($s['blockTime']) ? intval($s['blockTime']) * 1000 : null,
        'ok' => empty($s['err']),
        'memo' => isset($s['memo']) ? substr((string)$s['memo'], 0, 48) : null,
        'solscanUrl' => 'https://solscan.io/tx/' . $sig,
    ];
}

header('Cache-Control: public, max-age=15');
echo json_encode([
    'ok' => true,
    'address' => $address,
    'sol' => $solLamports !== null ? ($solLamports / 1e9) : 0,
    'tokens' => $tokens,
    'recentTxs' => $recentTxs,
]);
