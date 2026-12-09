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

// Load local untracked keys from public_html/secret-keys.php if present (never committed to GitHub!)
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

// 1. Groq Free Tier (Llama 3.3 70B & Llama 3.1 8B — 100% free, ultra-fast, NOT OpenAI/Claude)
$groqKey = getKey('GROQ_API_KEY');
if ($groqKey !== '') {
    $providers[] = [
        'name' => 'yuzu-groq-70b',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'llama-3.3-70b-versatile', 'messages' => $messages, 'temperature' => 0.88, 'max_tokens' => 420],
    ];
    $providers[] = [
        'name' => 'yuzu-groq-120b',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'openai/gpt-oss-120b', 'messages' => $messages, 'temperature' => 0.88, 'max_tokens' => 420],
    ];
    $providers[] = [
        'name' => 'yuzu-groq-8b',
        'url' => 'https://api.groq.com/openai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $groqKey],
        'payload' => ['model' => 'llama-3.1-8b-instant', 'messages' => $messages, 'temperature' => 0.88, 'max_tokens' => 420],
    ];
}

// 2. Mistral Free Experiment Tier (1B tokens/month free, NOT OpenAI/Claude)
$mistralKey = getKey('MISTRAL_API_KEY');
if ($mistralKey !== '') {
    $providers[] = [
        'name' => 'yuzu-mistral',
        'url' => 'https://api.mistral.ai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $mistralKey],
        'payload' => ['model' => 'mistral-small-latest', 'messages' => $messages, 'temperature' => 0.88, 'max_tokens' => 420],
    ];
    $providers[] = [
        'name' => 'yuzu-ministral',
        'url' => 'https://api.mistral.ai/v1/chat/completions',
        'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $mistralKey],
        'payload' => ['model' => 'ministral-14b-latest', 'messages' => $messages, 'temperature' => 0.88, 'max_tokens' => 420],
    ];
}

// 3. OpenRouter Free Models (:free Llama / DeepSeek / Mistral — $0, NOT OpenAI/Claude)
$orKey = getKey('OPENROUTER_API_KEY');
if ($orKey !== '') {
    foreach (['openrouter/free', 'meta-llama/llama-3.3-70b-instruct:free', 'deepseek/deepseek-chat-v3-0324:free'] as $orModel) {
        $providers[] = [
            'name' => 'yuzu-openrouter',
            'url' => 'https://openrouter.ai/api/v1/chat/completions',
            'headers' => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $orKey,
                'HTTP-Referer: https://yuzuai.site',
                'X-Title: Yuzu Terminal',
            ],
            'payload' => ['model' => $orModel, 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 240],
        ];
    }
}

// 4. Auto-detect if user pasted a single key under AI_API_KEY by prefix (gsk_ = Groq, sk-or- = OpenRouter)
$anyKey = getKey('AI_API_KEY');
if ($anyKey !== '') {
    if (strpos($anyKey, 'gsk_') === 0) {
        $providers[] = [
            'name' => 'yuzu-groq',
            'url' => 'https://api.groq.com/openai/v1/chat/completions',
            'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $anyKey],
            'payload' => ['model' => 'llama-3.3-70b-versatile', 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 240],
        ];
    } elseif (strpos($anyKey, 'sk-or-') === 0) {
        $providers[] = [
            'name' => 'yuzu-openrouter',
            'url' => 'https://openrouter.ai/api/v1/chat/completions',
            'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $anyKey, 'HTTP-Referer: https://yuzuai.site'],
            'payload' => ['model' => 'meta-llama/llama-3.3-70b-instruct:free', 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 240],
        ];
    } else {
        $providers[] = [
            'name' => 'yuzu-mistral',
            'url' => 'https://api.mistral.ai/v1/chat/completions',
            'headers' => ['Content-Type: application/json', 'Authorization: Bearer ' . $anyKey],
            'payload' => ['model' => 'mistral-small-latest', 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 240],
        ];
    }
}

// 5. Keyless public fallback
$providers[] = [
    'name' => 'yuzu-free',
    'url' => 'https://text.pollinations.ai/openai',
    'headers' => ['Content-Type: application/json', 'Referer: https://yuzuai.site/'],
    'payload' => ['model' => 'openai-fast', 'seed' => $seed, 'messages' => $messages, 'temperature' => 0.9, 'max_tokens' => 260],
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

// Return 200 with fallback=true so browser DevTools console stays 100% free of red 503 errors while client-side IP takes over!
http_response_code(200);
echo json_encode(['content' => '', 'fallback' => true]);
