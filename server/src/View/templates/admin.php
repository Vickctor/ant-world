<?php
/**
 * @var AntWorld\Service\StatusReport $status
 * @var list<AntWorld\Model\Invite> $invites
 * @var string $token
 * @var ?string $newCode
 */
$root = $newCode === null ? '' : '../';
$mark = static fn (bool $good): string => $good ? 'good' : 'bad';
$day = static fn (int $ms): string => date('Y. m. d.', intdiv($ms, 1000));
$hidden = '<input type="hidden" name="token" value="' . $token . '">';
?>
<!doctype html>
<html lang="hu">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Hangyavilág – mentésszerver</title>
<link rel="stylesheet" href="<?= $root ?>admin.css">
<main>
  <h1>Mentésszerver</h1>

  <h2>Állapot</h2>
  <ul>
    <li class="good">PHP <?= $status->phpVersion ?></li>
    <li class="<?= $mark($status->storageWritable) ?>">
      <?= $status->storageWritable ? 'A tárolómappa írható' : 'A tárolómappa nem írható: adj rá írási jogot' ?>
    </li>
    <li class="<?= $mark($status->databaseReached) ?>">
      <?= $status->databaseReached ? 'Az adatbázis elérhető' : 'Az adatbázis nem érhető el: ellenőrizd a config.php adatait' ?>
    </li>
    <?php if ($status->ready()): ?>
      <li class="good"><?= $status->vaults ?> játékos, <?= number_format($status->bytes / 1e6, 1, ',', ' ') ?> MB mentés</li>
    <?php endif ?>
  </ul>
  <?php if ($status->needsInstall()): ?>
    <form method="post" action="<?= $root ?>admin/install"><?= $hidden ?>
      <button><?= $status->schemaVersion === 0 ? 'Táblák létrehozása' : 'Táblák frissítése' ?></button>
    </form>
  <?php endif ?>

  <?php if ($status->ready()): ?>
    <h2>Meghívók</h2>
    <?php if ($newCode !== null): ?>
      <p>Az új meghívó, most látod utoljára:</p>
      <p class="code"><?= $newCode ?></p>
    <?php endif ?>
    <form method="post" action="<?= $root ?>admin/invite"><?= $hidden ?>
      <button>Új meghívó</button>
    </form>
    <?php if ($invites !== []): ?>
      <table>
        <tr><th>Készült</th><th>Lejár</th><th></th></tr>
        <?php foreach ($invites as $invite): ?>
          <tr>
            <td><?= $day($invite->createdAt) ?></td>
            <td><?= $day($invite->expiresAt) ?></td>
            <td>
              <form method="post" action="<?= $root ?>admin/revoke"><?= $hidden ?>
                <input type="hidden" name="invite" value="<?= $invite->codeHash ?>">
                <button class="quiet">Visszavonás</button>
              </form>
            </td>
          </tr>
        <?php endforeach ?>
      </table>
    <?php endif ?>
  <?php endif ?>

  <form method="post" action="<?= $root ?>admin/logout"><?= $hidden ?>
    <button class="quiet">Kilépés</button>
  </form>
</main>
</html>
