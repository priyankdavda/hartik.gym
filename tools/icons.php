<?php
// makes the two PNG icons (same drawing as icon.svg):  php -d extension=gd tools/icons.php
foreach ([192, 512] as $s) {
    $im = imagecreatetruecolor($s, $s);
    imagefill($im, 0, 0, imagecolorallocate($im, 0x5b, 0x5b, 0xd6));
    $w = imagecolorallocate($im, 255, 255, 255);
    foreach ([[14, 34, 10, 16], [27, 25, 10, 25], [40, 15, 10, 35]] as [$x, $y, $bw, $bh]) {
        imagefilledrectangle($im, (int) ($x * $s / 64), (int) ($y * $s / 64), (int) (($x + $bw) * $s / 64), (int) (($y + $bh) * $s / 64), $w);
    }
    imagepng($im, __DIR__ . "/../public/icon-$s.png");
}
