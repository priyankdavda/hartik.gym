/* The body map: front and back figures drawn here; every muscle is a tappable shape.
   Shapes are drawn for the left half only and mirrored for the right half. */
(function () {
  'use strict';
  var RB = window.RB = window.RB || {};
  var NAMES = {
    neck: 'Neck', traps: 'Traps', shoulders: 'Shoulders', chest: 'Chest', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
    abdominals: 'Abs', lats: 'Lats', 'middle back': 'Middle back', 'lower back': 'Lower back', glutes: 'Glutes',
    quadriceps: 'Quads', hamstrings: 'Hamstrings', adductors: 'Inner thigh', abductors: 'Outer hip', calves: 'Calves'
  };
  var OUTLINE = 'M100 66 L88 70 C76 76 58 74 50 84 C42 92 42 104 42 116 C40 134 35 148 33 162 C29 178 25 192 23 206 C20 216 15 222 14 232 C13 242 18 246 23 241 L29 233 L31 242 C36 240 37 230 35 221 C41 208 47 194 51 181 C56 170 58 160 59 148 L65 122 C66 142 71 156 72 172 C73 186 68 198 66 212 C62 234 61 254 63 276 C65 292 68 302 70 312 C67 326 65 344 69 362 C73 382 77 398 79 408 C77 416 70 422 72 429 C77 434 90 433 93 429 L93 410 C95 392 97 372 96 352 C96 336 93 322 94 312 C96 296 98 276 99 254 L100 234 Z';
  var SHOULDER = 'M66 79 C53 80 45 91 45 106 C45 112 47 117 51 118 C57 111 62 101 70 94 C76 88 76 81 66 79 Z';
  var FOREARM = 'M43 161 C49 157 57 161 55 172 C51 189 43 205 35 220 C29 222 26 219 27 212 C30 195 35 177 43 161 Z';
  var FRONT = [
    ['neck', 'M90 56 L99 58 L99 74 L90 70 Z'],
    ['traps', 'M88 71 L78 77 L97 78 L98 75 Z'],
    ['shoulders', SHOULDER],
    ['chest', 'M74 85 C82 79 93 80 99 83 L99 118 C91 126 76 125 69 115 C67 104 69 93 74 85 Z'],
    ['biceps', 'M52 121 C58 114 65 117 63 129 C61 142 56 154 50 158 C44 156 43 146 45 136 C46 129 48 125 52 121 Z'],
    ['forearms', FOREARM],
    ['abdominals', 'M84 127 L99 127 L99 204 C92 206 86 200 84 192 Z'],
    ['abdominals', 'M72 124 C74 129 79 133 82 136 L82 188 C78 184 75 177 74 171 C73 156 70 138 72 124 Z'],
    ['abductors', 'M70 194 C75 199 79 205 79 212 C74 226 69 236 65 242 C65 226 66 209 70 194 Z'],
    ['quadriceps', 'M80 213 C87 216 92 228 92 242 C93 266 92 291 88 306 C83 313 76 310 72 302 C66 282 64 256 68 241 C72 229 76 219 80 213 Z'],
    ['adductors', 'M84 209 C91 211 98 219 99 228 L97 253 C96 262 95 268 94 271 C93 250 91 231 84 209 Z'],
    ['calves', 'M72 323 C78 316 89 318 91 327 C93 345 91 364 88 382 C84 387 80 385 78 378 C72 362 68 341 72 323 Z']
  ];
  var BACK = [
    ['neck', 'M91 55 L99 55 L99 66 L91 67 Z'],
    ['traps', 'M99 66 L89 71 C81 76 72 79 66 80 C77 84 87 92 92 103 L99 124 Z'],
    ['shoulders', SHOULDER],
    ['triceps', 'M52 121 C59 114 66 119 63 131 C61 144 55 154 50 158 C44 154 43 144 45 134 C46 128 49 124 52 121 Z'],
    ['forearms', FOREARM],
    ['middle back', 'M99 127 L91 105 C86 97 80 92 74 91 C72 102 77 115 85 129 L99 156 Z'],
    ['lats', 'M71 97 C70 108 68 113 66 117 C68 135 72 151 76 165 C82 170 91 168 97 161 C89 148 80 133 76 120 C73 112 71 105 71 97 Z'],
    ['lower back', 'M99 161 C92 168 85 171 78 171 L77 190 C83 196 92 197 99 194 Z'],
    ['abductors', 'M73 192 C68 199 66 209 66 220 C70 213 76 204 84 198 Z'],
    ['glutes', 'M99 199 C90 196 80 199 74 207 C66 218 64 236 70 245 C80 251 93 247 99 237 Z'],
    ['hamstrings', 'M70 251 C80 255 92 251 98 245 C97 268 93 291 90 306 C84 311 76 309 72 301 C67 285 66 267 70 251 Z'],
    ['calves', 'M72 319 C78 312 90 314 92 325 C94 340 92 355 88 367 C84 373 80 372 77 366 C70 352 68 335 72 319 Z']
  ];

  function figure(parts, label, o) {
    var half = '<path class="skin" d="' + OUTLINE + '"/>' + parts.map(function (p) {
      var m = p[0], cls = 'mus';
      if (o.selected && o.selected.indexOf(m) >= 0) cls += ' on';
      if (o.heat && o.heat[m]) cls += ' h' + o.heat[m];
      return '<path class="' + cls + '" data-m="' + m + '"' + (o.tap ? ' data-act="muscle"' : '') + ' d="' + p[1] + '"><title>' + NAMES[m] + '</title></path>';
    }).join('');
    return '<figure><svg viewBox="0 0 200 440" role="img" aria-label="Body, ' + label + '"><ellipse class="skin" cx="100" cy="34" rx="19" ry="25"/>' +
      '<g>' + half + '</g><g transform="translate(200 0) scale(-1 1)">' + half + '</g></svg><figcaption>' + label + '</figcaption></figure>';
  }

  RB.body = {
    names: NAMES,
    /* o: {selected: [muscles], heat: {muscle: 1..4}, tap: true} */
    html: function (o) { o = o || {}; return '<div class="bodymap' + (o.small ? ' small' : '') + '">' + figure(FRONT, 'Front', o) + figure(BACK, 'Back', o) + '</div>'; }
  };
})();
