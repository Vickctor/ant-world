<?php

declare(strict_types=1);

namespace AntWorld;

use AntWorld\Controller\AdminController;
use AntWorld\Controller\AdminSession;
use AntWorld\Controller\HealthController;
use AntWorld\Controller\SaveController;
use AntWorld\Controller\VaultAccess;
use AntWorld\Controller\VaultController;
use AntWorld\Http\Cors;
use AntWorld\Http\HttpError;
use AntWorld\Http\Request;
use AntWorld\Http\Response;
use AntWorld\Http\Router;
use AntWorld\Infrastructure\Database;
use AntWorld\Infrastructure\FileBlobStore;
use AntWorld\Infrastructure\Meta;
use AntWorld\Infrastructure\Schema;
use AntWorld\Infrastructure\SqlInviteRepository;
use AntWorld\Infrastructure\SqlSaveRepository;
use AntWorld\Infrastructure\SqlVaultRepository;
use AntWorld\Model\Clock;
use AntWorld\Model\Refused;
use AntWorld\Service\Housekeeper;
use AntWorld\Service\InviteService;
use AntWorld\Service\Retention;
use AntWorld\Service\SaveService;
use AntWorld\Service\ServerStatus;
use AntWorld\Service\VaultService;
use AntWorld\View\AdminView;
use AntWorld\View\JsonView;
use Throwable;

/** Puts the server together (the only place that builds its parts) and answers requests. */
final readonly class Application
{
    private const HEADERS = [
        'Cache-Control' => 'no-store',
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy' => 'no-referrer',
    ];

    private Cors $cors;
    private JsonView $json;
    private Router $router;

    public function __construct(private Config $config, Clock $clock)
    {
        $db = new Database($config);
        $meta = new Meta($db);
        $vaults = new SqlVaultRepository($db);
        $saves = new SqlSaveRepository($db);
        $invites = new SqlInviteRepository($db);
        $blobs = new FileBlobStore($config->storageDir);

        $vaultService = new VaultService($vaults, $saves, $invites, $blobs, $db, $clock, $config);
        $saveService = new SaveService($vaults, $saves, $blobs, $db, $clock, $config);
        $housekeeper = new Housekeeper(
            $vaults,
            $saves,
            $invites,
            $blobs,
            $meta,
            $vaultService,
            new Retention(),
            $clock,
            $config,
        );

        $this->cors = new Cors($config->allowedOrigins);
        $this->json = new JsonView($clock);
        $access = new VaultAccess($vaultService);
        $this->router = self::routes(
            new HealthController($this->json),
            new VaultController($access, $vaultService, $saveService, $this->json),
            new SaveController($access, $saveService, $housekeeper, $this->json),
            new AdminController(
                new AdminSession($config, $clock),
                new ServerStatus(new Schema($db, $meta), $vaults, $saves, $blobs),
                new InviteService($invites, $clock, $config),
                new AdminView(),
            ),
        );
    }

    public function handle(Request $request): Response
    {
        return $this->cors->decorate($request, $this->answer($request)->with(self::HEADERS));
    }

    private function answer(Request $request): Response
    {
        try {
            if ($this->config->requireHttps && !$request->secure) {
                throw new HttpError(403, 'https-only');
            }
            return $request->method === 'OPTIONS'
                ? $this->cors->preflight()
                : $this->router->dispatch($request);
        } catch (HttpError $error) {
            return $this->json->error($error);
        } catch (Refused $refused) {
            return $this->json->error(HttpError::of($refused));
        } catch (Throwable $error) {
            // The details stay in the server's own log; no address or token is written there.
            error_log('ant-world: ' . $error::class . ': ' . $error->getMessage());
            return $this->json->error(new HttpError(500, 'server-error'));
        }
    }

    private static function routes(
        HealthController $health,
        VaultController $vault,
        SaveController $saves,
        AdminController $admin,
    ): Router {
        return (new Router())
            ->add('GET', '/v1/health', $health->show(...))
            ->add('GET', '/v1/vault', $vault->show(...))
            ->add('POST', '/v1/vault', $vault->create(...))
            ->add('DELETE', '/v1/vault', $vault->delete(...))
            ->add('POST', '/v1/lease', $vault->lease(...))
            ->add('DELETE', '/v1/lease', $vault->release(...))
            ->add('GET', '/v1/saves', $saves->index(...))
            ->add('PUT', '/v1/saves', $saves->store(...))
            ->add('GET', '/v1/saves/{revision}', $saves->show(...))
            ->add('GET', '/admin', $admin->show(...))
            ->add('POST', '/admin/login', $admin->login(...))
            ->add('POST', '/admin/logout', $admin->logout(...))
            ->add('POST', '/admin/install', $admin->install(...))
            ->add('POST', '/admin/invite', $admin->invite(...))
            ->add('POST', '/admin/revoke', $admin->revoke(...));
    }
}
