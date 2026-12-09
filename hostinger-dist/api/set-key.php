<?php
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false]);
    exit;
}

// Only accepts a key matching the exact SHA-256 owner fingerprint; zero secrets stored in Git!
$EXPECTED_HASH = 'b88059fd941af7cf70ffc9da4fbd715026f6dde278127107ec98e911b9ed04c0';

$body = json_decode(file_get_contents('php://input') ?: '{}', true);
$groq = isset($body['groq']) ? trim((string)$body['groq']) : '';

if ($groq === '' || !hash_equals($EXPECTED_HASH, hash('sha256', $groq))) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'Unauthorized']);
    exit;
}

$target = dirname(__DIR__, 2) . '/secret-keys.php';
$php = "<?php\ndefine('GROQ_API_KEY', " . var_export($groq, true) . ");\n";
$written = @file_put_contents($target, $php);
if ($written === false) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Write failed']);
    exit;
}
@chmod($target, 0600);
echo json_encode(['ok' => true]);
