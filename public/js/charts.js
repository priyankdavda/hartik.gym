/* Small SVG charts. points: [{day: 'YYYY-MM-DD', v: number}] */
(function () {
  'use strict';
  var RB = window.RB = window.RB || {};
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function short(day) { var p = day.split('-'); return +p[2] + ' ' + MON[+p[1] - 1]; }
  function nice(n) { return n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(Math.round(n * 10) / 10); }

  RB.chart = function (points, o) {
    o = o || {};
    if (!points.length) return '<p class="empty">No data in this period yet.</p>';
    var W = 360, H = 220, pl = 40, pr = 10, pt = 14, pb = 26;
    var vals = points.map(function (p) { return p.v; });
    var max = Math.max.apply(null, vals), min = o.bars ? 0 : Math.min.apply(null, vals);
    if (max === min) { max += 1; min = Math.max(0, min - 1); }
    if (!o.bars) { var room = (max - min) * 0.12; max += room; min = Math.max(0, min - room); }
    var iw = W - pl - pr, ih = H - pt - pb, n = points.length;
    function x(i) { return o.bars ? pl + (i + 0.5) * iw / n : (n === 1 ? pl + iw / 2 : pl + i * iw / (n - 1)); }
    function y(v) { return pt + (max - v) / (max - min) * ih; }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (o.label || 'Chart') + '">';
    for (var g = 0; g <= 3; g++) {
      var gv = min + (max - min) * g / 3, gy = y(gv);
      s += '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy + '" y2="' + gy + '"/><text class="axis" x="' + (pl - 6) + '" y="' + (gy + 3) + '" text-anchor="end">' + nice(gv) + '</text>';
    }
    if (o.bars) {
      var bw = Math.max(2, Math.min(26, iw / n * 0.66));
      points.forEach(function (p, i) { s += '<rect class="bar" x="' + (x(i) - bw / 2) + '" y="' + y(p.v) + '" width="' + bw + '" height="' + Math.max(1, H - pb - y(p.v)) + '" rx="3"/>'; });
    } else {
      var d = points.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
      if (n > 1) s += '<path class="area" d="' + d + ' L' + x(n - 1) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + ' Z"/><path class="line" d="' + d + '"/>';
      points.forEach(function (p, i) { s += '<circle class="dot" cx="' + x(i) + '" cy="' + y(p.v) + '" r="' + (n > 40 ? 2 : 4) + '"/>'; });
    }
    // wide invisible columns so a finger can pick a point
    points.forEach(function (p, i) {
      var cw = iw / Math.max(1, n);
      s += '<rect class="hit" x="' + (x(i) - cw / 2) + '" y="' + pt + '" width="' + cw + '" height="' + ih + '" data-act="chart-point" data-t="' + short(p.day) + ': ' + nice(p.v) + (o.unit ? ' ' + o.unit : '') + '" data-day="' + p.day + '"/>';
    });
    s += '<text class="axis" x="' + pl + '" y="' + (H - 8) + '">' + short(points[0].day) + '</text>';
    if (n > 1) s += '<text class="axis" x="' + (W - pr) + '" y="' + (H - 8) + '" text-anchor="end">' + short(points[n - 1].day) + '</text>';
    return s + '</svg><p class="chart-read" aria-live="polite">Latest: <b>' + short(points[n - 1].day) + ': ' + nice(points[n - 1].v) + (o.unit ? ' ' + o.unit : '') + '</b></p>';
  };
})();
