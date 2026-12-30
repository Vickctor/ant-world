<?php

declare(strict_types=1);

// Copy to config.php and fill in. config.php never goes into the repository.
return [
    'dsn' => 'mysql:host=localhost;dbname=DATABASE;charset=utf8mb4',
    'db_user' => 'USER',
    'db_password' => 'PASSWORD',

    // Signs in to /admin: at least 24 random characters.
    'admin_key' => '',

    // The addresses the game runs at (no trailing slash).
    'allowed_origins' => ['https://vickctor.github.io'],

    // Where the encrypted saves are kept; best outside the web root.
    'storage_dir' => __DIR__ . '/storage',

    'require_https' => true,
];
