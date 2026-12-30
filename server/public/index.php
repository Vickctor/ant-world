<?php

declare(strict_types=1);

use AntWorld\Application;
use AntWorld\Config;
use AntWorld\Http\Request;
use AntWorld\Infrastructure\SystemClock;

ini_set('display_errors', '0');
header_remove('X-Powered-By'); // It tells the PHP version.
require dirname(__DIR__) . '/src/autoload.php';

$configFile = dirname(__DIR__) . '/config.php';
if (!is_file($configFile)) {
    http_response_code(503);
    error_log('ant-world: config.php is missing');
    exit;
}

$config = Config::fromArray(require $configFile);
(new Application($config, new SystemClock()))
    ->handle(Request::fromGlobals($config->maxSaveBytes))
    ->send();
