<?php
/* Usage counter (Dec 18): how many plays start and how many reach the end card. Anonymous by design: one JSON file of
   totals per day, no cookie, no visitor id, no IP address, no user agent, no time finer than the day.
     POST api/count.php   body "start" or "finish" (the game sends them: game/src/game/usage.js)  -> 204
     GET  api/count.php   the counts as a small table (plain text)
     api/counts.json      the file itself, written next to this script on the server (made on the first count)
   Needs a server that runs PHP (most FTP web spaces do) and may write into this folder. counts.json exists on the server
   only: uploads of the site never contain it, so they don't reset it. Do not delete it there when you upload.
   To keep the numbers private, set $KEY below: the table then needs api/count.php?key=<it>; counts.json stays readable
   by its address unless the server blocks it (e.g. Apache: a "Require all denied" rule for it in .htaccess). */
$KEY = '';
$FILE = __DIR__ . '/counts.json';
$EVENTS = ['start', 'finish'];
date_default_timezone_set('Europe/Berlin');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function read_counts($fh) {
  $c = json_decode(stream_get_contents($fh), true);
  if (!is_array($c)) $c = [];
  $c += ['total' => ['start' => 0, 'finish' => 0], 'days' => []];
  return $c;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  // only the game's own pages
  $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
  if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '')) { http_response_code(403); exit; }
  $ev = trim(substr((string)file_get_contents('php://input'), 0, 16));
  if (!in_array($ev, $EVENTS, true)) { http_response_code(400); exit; }
  // one writer at a time (flock): two plays ending in the same moment are both counted
  $fh = @fopen($FILE, 'c+');
  if (!$fh || !flock($fh, LOCK_EX)) { http_response_code(503); exit; }
  $c = read_counts($fh); $day = date('Y-m-d');
  if (!isset($c['days'][$day])) $c['days'][$day] = ['start' => 0, 'finish' => 0];
  $c['total'][$ev] = ($c['total'][$ev] ?? 0) + 1;
  $c['days'][$day][$ev] = ($c['days'][$day][$ev] ?? 0) + 1;
  $c['updated'] = $day;
  rewind($fh); ftruncate($fh, 0); fwrite($fh, json_encode($c, JSON_PRETTY_PRINT) . "\n"); fflush($fh);
  flock($fh, LOCK_UN); fclose($fh);
  http_response_code(204); exit;
}

if ($KEY !== '' && ($_GET['key'] ?? '') !== $KEY) { http_response_code(404); echo 'not found'; exit; }
$c = ['total' => ['start' => 0, 'finish' => 0], 'days' => []];
if (($fh = @fopen($FILE, 'r'))) { flock($fh, LOCK_SH); $c = read_counts($fh); flock($fh, LOCK_UN); fclose($fh); }
header('Content-Type: text/plain; charset=utf-8');
$row = function ($name, $v) {
  $pct = $v['start'] ? round($v['finish'] / $v['start'] * 100) . ' %' : '-';
  return sprintf("%-10s  %7d  %8d  %8s\n", $name, $v['start'], $v['finish'], $pct);
};
echo "Santa braucht deine Hilfe: plays\n\n";
printf("%-10s  %7s  %8s  %8s\n", 'day', 'started', 'finished', 'finished');
ksort($c['days']);
foreach ($c['days'] as $d => $v) echo $row($d, $v + ['start' => 0, 'finish' => 0]);
echo $row('total', $c['total']);
