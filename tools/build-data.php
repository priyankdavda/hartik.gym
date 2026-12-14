<?php
// One-time tool (command line): builds public/data/exercises.json and small photos from free-exercise-db (public domain).
//   php -d extension=gd tools/build-data.php <folder with exercises.json and raw/ photos>
if (PHP_SAPI !== 'cli' || empty($argv[1])) { exit("usage: php tools/build-data.php <source folder>\n"); }
$src = rtrim($argv[1], '/\\');
$pub = __DIR__ . '/../public';
$all = json_decode(file_get_contents("$src/exercises.json"), true);
$out = [];
$photos = 0;
foreach ($all as $e) {
    $id = preg_replace('/[^A-Za-z0-9_-]/', '_', $e['id']);
    $n = 0;
    for ($i = 0; $i < 2; $i++) {
        $from = "$src/raw/$id-$i.jpg";
        $to = "$pub/img/ex/$id-$i.jpg";
        if (!is_file($from)) { break; }
        if (!is_file($to)) {
            $img = @imagecreatefromjpeg($from);
            if (!$img) { break; }
            $w = imagesx($img);
            $small = $w > 420 ? imagescale($img, 420) : $img;
            imagejpeg($small, $to, 68);
        }
        $n++;
        $photos++;
    }
    $out[] = [
        'id' => $id,
        'n' => $e['name'],
        'm' => $e['primaryMuscles'],
        'm2' => $e['secondaryMuscles'],
        'eq' => $e['equipment'] ?? 'other',
        'c' => $e['category'],
        'lv' => $e['level'],
        'i' => $e['instructions'],
        'img' => $n,
    ];
}
usort($out, fn($a, $b) => strcasecmp($a['n'], $b['n']));
file_put_contents("$pub/data/exercises.json", json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
echo count($out) . " exercises, $photos photos\n";
