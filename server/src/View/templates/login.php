<?php /** @var bool $wrongKey */ ?>
<!doctype html>
<html lang="hu">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Hangyavilág – mentésszerver</title>
<link rel="stylesheet" href="<?= $wrongKey ? '../' : '' ?>admin.css">
<main>
  <h1>Mentésszerver</h1>
  <?php if ($wrongKey): ?><p class="bad">Ez a kulcs nem jó.</p><?php endif ?>
  <form method="post" action="<?= $wrongKey ? '' : 'admin/login' ?>">
    <label>Admin kulcs (a config.php-ból)
      <input type="password" name="key" required autocomplete="current-password">
    </label>
    <button>Belépés</button>
  </form>
</main>
</html>
