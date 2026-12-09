<?php
header('Access-Control-Allow-Origin: *');

if ($_SERVER['REQUEST_METHOD'] !== 'GET' && $_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Method Not Allowed']);
    exit;
}

$text = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode(file_get_contents('php://input') ?: '{}', true);
    $text = isset($body['text']) ? trim((string)$body['text']) : '';
} else {
    $text = isset($_GET['text']) ? trim((string)$_GET['text']) : '';
}
$text = mb_substr($text, 0, 420);

if ($text === '') {
    http_response_code(400);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Missing text']);
    exit;
}

$openaiKey = getenv('OPENAI_API_KEY') ?: '';
if ($openaiKey !== '') {
    $ch = curl_init('https://api.openai.com/v1/audio/speech');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $openaiKey],
        CURLOPT_POSTFIELDS => json_encode([
            'model' => getenv('OPENAI_TTS_MODEL') ?: 'gpt-4o-mini-tts',
            'voice' => getenv('OPENAI_TTS_VOICE') ?: 'nova',
            'input' => $text,
            'response_format' => 'mp3',
        ]),
        CURLOPT_TIMEOUT => 12,
    ]);
    $audio = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code === 200 && $audio) {
        header('Content-Type: audio/mpeg');
        header('Cache-Control: no-store');
        echo $audio;
        exit;
    }
}

http_response_code(503);
header('Content-Type: application/json');
echo json_encode(['error' => 'Neural TTS key not configured; client uses Web Speech API fallback']);
