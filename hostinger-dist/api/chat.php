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

$localKeysFile = dirname(__DIR__, 2) . '/secret-keys.php';
if (is_file($localKeysFile)) {
    @include_once $localKeysFile;
}

function getKey($name) {
    if (defined($name) && constant($name) !== '') return constant($name);
    $v = getenv($name);
    return ($v !== false && $v !== '') ? $v : '';
}

$raw = file_get_contents('php://input');
$body = json_decode($raw ?: '{}', true);
if (!is_array($body)) $body = [];

$messages = isset($body['messages']) && is_array($body['messages']) ? $body['messages'] : [];
$seed = isset($body['seed']) ? intval($body['seed']) : mt_rand(1, 99999);

$providers = [];

// 1. Groq High-Speed Open-Weights Cascade (120B -> Qwen 3.8 27B -> 20B)
$groqKey = getKey('GROQ_API_KEY');
if ($groqKey !== '') {
    $providers[] = [
        'name' => 'yuzu-neural-120b',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'openai/gpt-oss-120b', 'reasoning_effort' => 'low', 'messages' => $messages, 'temperature' => 0.86, 'max_tokens' => 900],
    ];
    $providers[] = [
        'name' => 'yuzu-qwen-27b',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'qwen/qwen3.8-27b', 'messages' => $messages, 'temperature' => 0.86, 'max_tokens' => 900],
    ];
    $providers[] = [
        'name' => 'yuzu-neural-20b',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'openai/gpt-oss-20b', 'reasoning_effort' => 'low', 'messages' => $messages, 'temperature' => 0.86, 'max_tokens' => 900],
    ];
}

// 2. Mistral (if funded)
$mistralKey = getKey('MISTRAL_API_KEY');
if ($mistralKey !== '') {
    $providers[] = [
        'name' => 'yuzu-mistral',
        'url' => 'https://api.mistral.ai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $mistralKey],
        'payload' => ['model' => 'mistral-small-latest', 'messages' => $messages, 'temperature' => 0.86, 'max_tokens' => 500],
    ];
}

// 3. OpenRouter Free Router
$orKey = getKey('OPENROUTER_API_KEY');
if ($orKey !== '') {
    $providers[] = [
        'name' => 'yuzu-openrouter',
        'url' => 'https://openrouter.ai/api/v1/chat/completions',
        'headers' => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $orKey,
            'HTTP-Referer: https://yuzuai.site',
            'X-Title: Yuzu Terminal',
        ],
        'payload' => ['model' => 'openrouter/free', 'messages' => $messages, 'temperature' => 0.86, 'max_tokens' => 500],
    ];
}

// 4. Keyless public backup
$providers[] = [
    'name' => 'yuzu-free',
    'url' => 'https://text.pollinations.ai/openai',
    'headers' => ['Content-Type: application/json', 'Referer: https://yuzuai.site/'],
    'payload' => ['model' => 'openai-fast', 'seed' => $seed, 'messages' => $messages, 'temperature' => 0.88, 'max_tokens' => 380],
];

foreach ($providers as $prov) {
    $ch = curl_init($prov['url']);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $prov['headers'],
        CURLOPT_POSTFIELDS => json_encode($prov['payload']),
        CURLOPT_TIMEOUT => 14,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_USERAGENT => 'YuzuTerminal/2.7',
    ]);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($code >= 200 && $code < 300 && $resp) {
        $j = json_decode($resp, true);
        $content = isset($j['choices'][0]['message']['content']) ? (string)$j['choices'][0]['message']['content'] : '';
        // Strip internal <think>...</think> blocks if any reasoning model outputs them
        $content = trim(preg_replace('/<think>[\s\S]*?<\/think>/i', '', $content));
        if ($content !== '') {
            echo json_encode(['content' => $content, 'provider' => $prov['name']]);
            exit;
        }
    }
}

http_response_code(200);
echo json_encode(['content' => '', 'fallback' => true]);
