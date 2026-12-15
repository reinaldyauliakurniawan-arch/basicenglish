<?php
// Backend untuk akun & sinkron progres. Butuh PHP 8 + MySQL (mis. InfinityFree).
// Endpoint: api.php?action=me|register|login|logout|load|save
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out(int $code, array $body): never {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

set_exception_handler(fn() => out(500, ['error' => 'server']));

$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) out(503, ['error' => 'not_configured']);
$cfg = require $cfgFile;

$action = $_GET['action'] ?? '';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
// CSRF guard: browsers can't send this header cross-site without a CORS preflight, which we never allow.
if ($post && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'fetch') out(403, ['error' => 'forbidden']);

session_set_cookie_params([
    'lifetime' => 60 * 60 * 24 * 90, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
ini_set('session.gc_maxlifetime', (string)(60 * 60 * 24 * 90));
session_start();

try {
    $db = new PDO("mysql:host={$cfg['host']};dbname={$cfg['name']};charset=utf8mb4", $cfg['user'], $cfg['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException) {
    out(500, ['error' => 'db']);
}

$input = $post ? (json_decode(file_get_contents('php://input', false, null, 0, 1_100_000) ?: 'null', true) ?? []) : [];
$uid = $_SESSION['uid'] ?? null;

function credentials(array $in): array {
    $email = strtolower(trim((string)($in['email'] ?? '')));
    $pass = (string)($in['password'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) out(400, ['error' => 'email']);
    if (strlen($pass) < 6 || strlen($pass) > 72) out(400, ['error' => 'password']);
    return [$email, $pass];
}
function signIn(int $id, string $email): never {
    session_regenerate_id(true);
    $_SESSION['uid'] = $id;
    $_SESSION['email'] = $email;
    out(200, ['email' => $email]);
}

switch ($action) {
    case 'me':
        out(200, ['email' => $uid ? $_SESSION['email'] : null]);

    case 'register':
        if (!$post) out(405, ['error' => 'method']);
        [$email, $pass] = credentials($input);
        $add = fn() => $db->prepare('INSERT INTO users (email, pass) VALUES (?, ?)')->execute([$email, password_hash($pass, PASSWORD_DEFAULT)]);
        try {
            try { $add(); } catch (PDOException $e) {
                if ($e->errorInfo[1] !== 1146) throw $e;
                $db->exec(file_get_contents(__DIR__ . '/schema.sql')); // first sign-up on a fresh database: create the tables
                $add();
            }
        } catch (PDOException $e) {
            if ($e->errorInfo[1] === 1062) out(409, ['error' => 'exists']);
            throw $e;
        }
        signIn((int)$db->lastInsertId(), $email);

    case 'login':
        if (!$post) out(405, ['error' => 'method']);
        [$email, $pass] = credentials($input);
        $st = $db->prepare('SELECT id, pass FROM users WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();
        if (!$u || !password_verify($pass, $u['pass'])) {
            usleep(400_000); // slow down password guessing
            out(401, ['error' => 'credentials']);
        }
        signIn((int)$u['id'], $email);

    case 'logout':
        if (!$post) out(405, ['error' => 'method']);
        $_SESSION = [];
        session_destroy();
        out(200, ['ok' => true]);

    case 'load':
        if (!$uid) out(401, ['error' => 'auth']);
        $st = $db->prepare('SELECT data FROM progress WHERE user_id = ?');
        $st->execute([$uid]);
        $row = $st->fetch();
        out(200, ['data' => $row ? json_decode($row['data'], true) : null]);

    case 'save':
        if (!$post) out(405, ['error' => 'method']);
        if (!$uid) out(401, ['error' => 'auth']);
        $data = $input['data'] ?? null;
        if (!is_array($data) || !is_array($data['cards'] ?? null)) out(400, ['error' => 'data']);
        $json = json_encode($data, JSON_UNESCAPED_UNICODE);
        if (strlen($json) > 1_000_000) out(413, ['error' => 'too_large']);
        $db->prepare('INSERT INTO progress (user_id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)')
            ->execute([$uid, $json]);
        out(200, ['ok' => true]);

    default:
        out(404, ['error' => 'action']);
}
