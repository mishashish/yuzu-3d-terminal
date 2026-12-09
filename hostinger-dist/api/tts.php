<?php
header('Access-Control-Allow-Origin: *');

$localKeysFile = dirname(__DIR__, 2) . '/secret-keys.php';
if (is_file($localKeysFile)) {
    @include_once $localKeysFile;
}

$elevenKey = (defined('ELEVENLABS_API_KEY') ? constant('ELEVENLABS_API_KEY') : '') ?: (getenv('ELEVENLABS_API_KEY') ?: '');
if ($elevenKey === '') {
    // Clean 204 No Content -> client switches silently to free browser Web Speech API with zero console errors!
    http_response_code(204);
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
    http_response_code(204);
    exit;
}

$voiceId = (defined('ELEVENLABS_VOICE_ID') ? constant('ELEVENLABS_VOICE_ID') : '') ?: 'EXAVITQu4vr4xnSDxMaL';
$ch = curl_init('https://api.elevenlabs.io/v1/text-to-speech/' . urlencode($voiceId));
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'xi-api-key: ' . $elevenKey],
    CURLOPT_POSTFIELDS => json_encode(['text' => $text, 'model_id' => 'eleven_turbo_v2_5']),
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

http_response_code(204);
