<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method Not Allowed']);
    exit;
}

$raw = file_get_contents('php://input');
$body = json_decode($raw ?: '{}', true);
if (!is_array($body)) $body = [];

$messages = isset($body['messages']) && is_array($body['messages']) ? $body['messages'] : [];
$seed = isset($body['seed']) ? intval($body['seed']) : mt_rand(1, 99999);

$providers = [];

$groqKey = getenv('GROQ_API_KEY') ?: '';
if ($groqKey !== '') {
    $providers[] = [
        'name' => 'groq',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'llama-3.3-70b-versatile', 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 260],
    ];
}

$openaiKey = getenv('OPENAI_API_KEY') ?: '';
if ($openaiKey !== '') {
    $providers[] = [
        'name' => 'openai',
        'url' => 'https://api.openai.com/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $openaiKey],
        'payload' => ['model' => 'gpt-4o-mini', 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 260],
    ];
}

$providers[] = [
    'name' => 'pollinations-openai',
    'url' => 'https://text.pollinations.ai/openai',
    'headers' => ['Content-Type: application/json'],
    'payload' => ['model' => 'openai', 'seed' => $seed, 'messages' => $messages, 'temperature' => 0.92, 'max_tokens' => 320],
];
$providers[] = [
    'name' => 'pollinations-mistral',
    'url' => 'https://text.pollinations.ai/openai',
    'headers' => ['Content-Type: application/json'],
    'payload' => ['model' => 'mistral', 'seed' => $seed, 'messages' => $messages, 'temperature' => 0.92, 'max_tokens' => 280],
];
$providers[] = [
    'name' => 'airforce-llama',
    'url' => 'https://api.airforce/v1/chat/completions',
    'headers' => ['Content-Type: application/json'],
    'payload' => ['model' => 'llama-instant', 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 280],
];

foreach ($providers as $prov) {
    $ch = curl_init($prov['url']);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $prov['headers'],
        CURLOPT_POSTFIELDS => json_encode($prov['payload']),
        CURLOPT_TIMEOUT => 12,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_USERAGENT => 'YuzuTerminal/2.7',
    ]);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($code >= 200 && $code < 300 && $resp) {
        $j = json_decode($resp, true);
        $content = isset($j['choices'][0]['message']['content']) ? trim((string)$j['choices'][0]['message']['content']) : '';
        if ($content !== '') {
            echo json_encode(['content' => $content, 'provider' => $prov['name']]);
            exit;
        }
    }
}

http_response_code(503);
echo json_encode(['error' => 'All free LLM providers temporarily rate-limited']);
