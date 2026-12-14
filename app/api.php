<?php
// RepBook JSON API. Loaded by public/api/index.php.
declare(strict_types=1);

const SESSION_COOKIE = 'rb_session';
const SESSION_DAYS = 60;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(int $status, string $code, string $message): void
{
    out(['error' => $code, 'message' => $message], $status);
}

set_exception_handler(function (Throwable $e): void {
    error_log('repbook: ' . $e->getMessage());
    fail(500, 'server', 'Something went wrong on the server.');
});

$cfg = require __DIR__ . '/config.php';

/* ---------- request checks ---------- */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'method', 'Use POST.');
}
// A custom header cannot be sent by another website without a CORS preflight, which we never answer.
if (($_SERVER['HTTP_X_RB'] ?? '') !== '1') {
    fail(403, 'forbidden', 'Request refused.');
}
$raw = (string) file_get_contents('php://input', false, null, 0, 2 * 1024 * 1024 + 1);
if (strlen($raw) > 2 * 1024 * 1024) {
    fail(413, 'too_big', 'Request is too large.');
}
$in = json_decode($raw === '' ? '{}' : $raw, true);
if (!is_array($in)) {
    fail(400, 'bad_json', 'Bad request.');
}
$action = is_string($_GET['a'] ?? null) ? $_GET['a'] : '';

$pdo = new PDO(
    "mysql:host={$cfg['db_host']};port={$cfg['db_port']};dbname={$cfg['db_name']};charset=utf8mb4",
    $cfg['db_user'],
    $cfg['db_pass'],
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]
);

function q(string $sql, array $args = []): PDOStatement
{
    global $pdo;
    $st = $pdo->prepare($sql);
    $st->execute($args);
    return $st;
}

/* ---------- helpers ---------- */
function str_in(array $in, string $key): string
{
    return isset($in[$key]) && is_string($in[$key]) ? $in[$key] : '';
}
function client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}
function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}
function set_cookie_value(string $value, int $expires): void
{
    setcookie(SESSION_COOKIE, $value, ['expires' => $expires, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}
function start_session(int $userId): void
{
    $token = bin2hex(random_bytes(32));
    $expires = time() + SESSION_DAYS * 86400;
    q('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)', [hash('sha256', $token), $userId, $expires]);
    q('DELETE FROM sessions WHERE expires_at < ?', [time()]);
    set_cookie_value($token, $expires);
}
function current_user(): ?array
{
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) {
        return null;
    }
    $row = q('SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', [hash('sha256', $token), time()])->fetch();
    return $row ?: null;
}
function require_user(): array
{
    $u = current_user();
    if (!$u) {
        fail(401, 'login', 'Please log in again.');
    }
    return $u;
}
function too_many_attempts(string $email): bool
{
    $since = time() - 900;
    $byPair = (int) q('SELECT COUNT(*) FROM login_attempts WHERE email = ? AND ip = ? AND at > ?', [$email, client_ip(), $since])->fetchColumn();
    $byIp = (int) q('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND at > ?', [client_ip(), $since])->fetchColumn();
    return $byPair >= 8 || $byIp >= 40;
}
function check_password_rules(string $pw): void
{
    // bcrypt only reads the first 72 bytes and cannot take a zero byte
    if (strlen($pw) < 8 || strlen($pw) > 72 || strpos($pw, "\0") !== false) {
        fail(400, 'weak_password', 'Password must be 8 to 72 characters.');
    }
}

/* ---------- sync field rules ---------- */
function clean_id($v): ?string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9_-]{1,80}$/', $v) ? $v : null;
}
function clean_num($v, float $min, float $max): ?float
{
    return (is_int($v) || is_float($v)) && $v >= $min && $v <= $max ? (float) $v : null;
}
function clean_text($v, int $max): string
{
    return is_string($v) && preg_match('//u', $v) ? mb_substr(str_replace("\0", '', $v), 0, $max) : '';
}

const TABLES = ['sets' => 'sets', 'lists' => 'lists', 'custom' => 'custom_exercises', 'prefs' => 'prefs'];

/** Returns the column values for one record, or null when the record is not acceptable. */
function columns(string $type, array $d): ?array
{
    if ($type === 'sets') {
        $ex = clean_id($d['ex'] ?? null);
        $day = is_string($d['day'] ?? null) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $d['day'], $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? $d['day'] : null;
        $at = clean_num($d['at'] ?? null, 0, 4102444800000);
        if ($ex === null || $day === null || $at === null) {
            return null;
        }
        $reps = clean_num($d['r'] ?? null, 0, 10000);
        $w = clean_num($d['w'] ?? null, 0, 20000);
        $sec = clean_num($d['s'] ?? null, 0, 86400);
        return [
            'exercise_id' => $ex, 'reps' => $reps === null ? null : (int) $reps, 'weight' => $w === null ? null : round($w, 3),
            'seconds' => $sec === null ? null : (int) $sec, 'label' => clean_text($d['label'] ?? '', 20), 'note' => clean_text($d['note'] ?? '', 500),
            'done_at' => (int) $at, 'day' => $day, 'grp' => clean_id($d['grp'] ?? null) ?? '',
        ];
    }
    if ($type === 'lists') {
        $name = trim(clean_text($d['name'] ?? '', 60));
        if ($name === '') {
            return null;
        }
        $ids = [];
        foreach ((is_array($d['ex'] ?? null) ? $d['ex'] : []) as $x) {
            if (clean_id($x) !== null && count($ids) < 200) {
                $ids[] = $x;
            }
        }
        $color = is_string($d['color'] ?? null) && preg_match('/^#[0-9a-fA-F]{6}$/', $d['color']) ? $d['color'] : '';
        return ['name' => $name, 'color' => $color, 'exercises' => json_encode($ids), 'pos' => (int) (clean_num($d['pos'] ?? 0, -100000, 100000) ?? 0)];
    }
    if ($type === 'custom') {
        $name = trim(clean_text($d['name'] ?? '', 80));
        return $name === '' ? null : ['name' => $name, 'muscle' => clean_text($d['muscle'] ?? '', 30), 'equipment' => clean_text($d['equipment'] ?? '', 30)];
    }
    if ($type === 'prefs') {
        $json = json_encode($d, JSON_UNESCAPED_UNICODE);
        return $json === false || strlen($json) > 4000 ? null : ['data' => $json];
    }
    return null;
}

/** Database row back to the shape the app uses. */
function record(string $type, array $r): array
{
    if ($type === 'sets') {
        return [
            'ex' => $r['exercise_id'], 'r' => $r['reps'] === null ? null : (int) $r['reps'], 'w' => $r['weight'] === null ? null : (float) $r['weight'],
            's' => $r['seconds'] === null ? null : (int) $r['seconds'], 'label' => $r['label'], 'note' => $r['note'],
            'at' => (int) $r['done_at'], 'day' => $r['day'], 'grp' => $r['grp'],
        ];
    }
    if ($type === 'lists') {
        return ['name' => $r['name'], 'color' => $r['color'], 'ex' => json_decode($r['exercises'], true) ?: [], 'pos' => (int) $r['pos']];
    }
    if ($type === 'custom') {
        return ['name' => $r['name'], 'muscle' => $r['muscle'], 'equipment' => $r['equipment']];
    }
    return json_decode($r['data'], true) ?: [];
}

/* ---------- actions ---------- */
switch ($action) {
    case 'register': {
        if (empty($cfg['allow_register'])) {
            fail(403, 'closed', 'New accounts are turned off.');
        }
        $email = strtolower(trim(str_in($in, 'email')));
        $pw = str_in($in, 'password');
        if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            fail(400, 'email', 'Enter a valid email address.');
        }
        check_password_rules($pw);
        $recent = (int) q('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND email = ? AND at > ?', [client_ip(), '_register', time() - 3600])->fetchColumn();
        if ($recent >= (int) ($cfg['max_registrations_per_hour'] ?? 10)) {
            fail(429, 'slow_down', 'Too many new accounts from here. Try again later.');
        }
        q('INSERT INTO login_attempts (ip, email, at) VALUES (?,?,?)', [client_ip(), '_register', time()]);
        try {
            q('INSERT INTO users (email, pass_hash, created_at) VALUES (?,?,?)', [$email, password_hash($pw, PASSWORD_DEFAULT), time()]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                fail(409, 'exists', 'This email already has an account. Log in instead.');
            }
            throw $e;
        }
        $id = (int) $pdo->lastInsertId();
        start_session($id);
        out(['user' => ['id' => $id, 'email' => $email]]);
    }

    case 'login': {
        $email = strtolower(trim(str_in($in, 'email')));
        $pw = str_in($in, 'password');
        if ($email === '' || $pw === '' || strlen($email) > 190) {
            fail(400, 'missing', 'Enter your email and password.');
        }
        if (too_many_attempts($email)) {
            fail(429, 'slow_down', 'Too many wrong tries. Wait 15 minutes.');
        }
        $u = q('SELECT id, pass_hash FROM users WHERE email = ?', [$email])->fetch();
        // verify against a dummy hash for unknown emails so both cases take the same time
        $hash = $u ? $u['pass_hash'] : '$2y$10$abcdefghijklmnopqrstuuJH0Yv9m1cQ0cQbH0m4m0m0m0m0m0m0m';
        $ok = strlen($pw) <= 72 && strpos($pw, "\0") === false && password_verify($pw, $hash);
        if (!$u || !$ok) {
            q('INSERT INTO login_attempts (ip, email, at) VALUES (?,?,?)', [client_ip(), $email, time()]);
            q('DELETE FROM login_attempts WHERE at < ?', [time() - 86400]);
            fail(401, 'wrong', 'Email or password is wrong.');
        }
        start_session((int) $u['id']);
        out(['user' => ['id' => (int) $u['id'], 'email' => $email]]);
    }

    case 'me': {
        $u = require_user();
        out(['user' => ['id' => (int) $u['id'], 'email' => $u['email']]]);
    }

    case 'logout': {
        $token = $_COOKIE[SESSION_COOKIE] ?? '';
        if (is_string($token) && $token !== '') {
            q('DELETE FROM sessions WHERE token_hash = ?', [hash('sha256', $token)]);
        }
        set_cookie_value('', time() - 3600);
        out(['ok' => true]);
    }

    case 'password':
    case 'delete_account': {
        $u = require_user();
        if (too_many_attempts($u['email'])) {
            fail(429, 'slow_down', 'Too many wrong tries. Wait 15 minutes.');
        }
        $hash = (string) q('SELECT pass_hash FROM users WHERE id = ?', [$u['id']])->fetchColumn();
        $pw = str_in($in, 'password');
        if (strlen($pw) > 72 || strpos($pw, "\0") !== false || !password_verify($pw, $hash)) {
            q('INSERT INTO login_attempts (ip, email, at) VALUES (?,?,?)', [client_ip(), $u['email'], time()]);
            fail(403, 'wrong', 'Current password is wrong.');
        }
        if ($action === 'delete_account') {
            q('DELETE FROM users WHERE id = ?', [$u['id']]);   // every table follows through foreign keys
            set_cookie_value('', time() - 3600);
            out(['ok' => true]);
        }
        $new = str_in($in, 'new_password');
        check_password_rules($new);
        q('UPDATE users SET pass_hash = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $u['id']]);
        q('DELETE FROM sessions WHERE user_id = ?', [$u['id']]);   // log out every other device
        start_session((int) $u['id']);
        out(['ok' => true]);
    }

    case 'sync': {
        $u = require_user();
        $uid = (int) $u['id'];
        // The app says whose data it is holding; refuse to mix two accounts.
        if ((int) ($in['uid'] ?? 0) !== $uid) {
            fail(401, 'other_user', 'Another account is logged in. Please log in again.');
        }
        $since = max(0, (int) ($in['since'] ?? 0));
        $ops = is_array($in['ops'] ?? null) ? $in['ops'] : [];
        if (count($ops) > 500) {
            fail(413, 'too_many', 'Too many changes at once.');
        }
        $pdo->beginTransaction();
        $rev = (int) q('SELECT rev FROM users WHERE id = ? FOR UPDATE', [$uid])->fetchColumn();
        $refused = [];
        foreach ($ops as $op) {
            $type = is_array($op) && is_string($op['t'] ?? null) && isset(TABLES[$op['t']]) ? $op['t'] : null;
            $id = $type ? clean_id($op['id'] ?? null) : null;
            $at = $type ? clean_num($op['u'] ?? null, 0, 4102444800000) : null;
            if ($id === null || $at === null) {
                continue;
            }
            $table = TABLES[$type];
            $old = q("SELECT updated_at FROM `$table` WHERE user_id = ? AND id = ?", [$uid, $id])->fetch();
            if ($old && (int) $old['updated_at'] > (int) $at) {
                // a newer change from another device wins; make sure this device receives it
                q("UPDATE `$table` SET rev = ? WHERE user_id = ? AND id = ?", [++$rev, $uid, $id]);
                continue;
            }
            if (($op['d'] ?? null) === null) {
                if ($old) {
                    q("UPDATE `$table` SET deleted = 1, updated_at = ?, rev = ? WHERE user_id = ? AND id = ?", [(int) $at, ++$rev, $uid, $id]);
                }
                continue;
            }
            $cols = is_array($op['d']) ? columns($type, $op['d']) : null;
            if ($cols === null) {
                $refused[] = $type . ':' . $id;
                continue;
            }
            $cols += ['updated_at' => (int) $at, 'rev' => ++$rev, 'deleted' => 0];
            $names = array_keys($cols);
            q(
                "INSERT INTO `$table` (user_id, id, " . implode(', ', $names) . ') VALUES (' . implode(',', array_fill(0, count($names) + 2, '?')) . ') '
                . 'ON DUPLICATE KEY UPDATE ' . implode(', ', array_map(fn($n) => "$n = VALUES($n)", $names)),
                array_merge([$uid, $id], array_values($cols))
            );
        }
        q('UPDATE users SET rev = ? WHERE id = ?', [$rev, $uid]);

        $changes = [];
        foreach (TABLES as $type => $table) {
            foreach (q("SELECT * FROM `$table` WHERE user_id = ? AND rev > ? ORDER BY rev", [$uid, $since]) as $r) {
                $changes[] = ['t' => $type, 'id' => $r['id'], 'u' => (int) $r['updated_at'], 'd' => $r['deleted'] ? null : record($type, $r)];
            }
        }
        $pdo->commit();
        out(['rev' => $rev, 'changes' => $changes, 'refused' => $refused]);
    }

    default:
        fail(404, 'unknown', 'Unknown action.');
}
