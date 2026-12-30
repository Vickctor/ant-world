import { cloudCodeText, parseCloudCode } from '@application/cloud/cloudCode';
import { CloudController } from '@application/controllers/CloudController';
import { describe, expect, it, vi } from 'vitest';
import { FakeCloud, MemoryAccounts, signedIn } from '../../support/fakeCloud';

const SERVER = 'https://saves.example';
const SECRET = 'n'.repeat(43);
const invite = (value: string) => cloudCodeText({ kind: 'invite', server: SERVER, value });

function setup(accounts = new MemoryAccounts()) {
  const cloud = new FakeCloud();
  const onJoined = vi.fn();
  const newSecret = vi.fn(() => SECRET);
  const controller = new CloudController({
    ...{ accounts, onJoined, newSecret, openVault: cloud.vaultOf },
    newDevice: () => 'laptop',
    pageUrl: 'https://game.example/ants/',
    offered: '',
    onError: vi.fn(),
  });
  return { cloud, accounts, onJoined, newSecret, controller };
}

describe('CloudController', () => {
  it('opens a vault with an invite, and gives a link for the other device', async () => {
    const { controller, cloud, accounts, onJoined } = setup();
    await controller.signIn(invite(cloud.invite));
    expect(controller.getSnapshot()).toMatchObject({ signedIn: true, busy: false, problem: null });
    expect(accounts.account).toMatchObject({ server: SERVER, secret: SECRET, revision: 0 });
    expect(onJoined).not.toHaveBeenCalled();
    const link = controller.deviceLink();
    expect(link).toMatch(/^https:\/\/game\.example\/ants\/#HVE\./);
    expect(parseCloudCode(link)).toEqual({ kind: 'device', server: SERVER, value: SECRET });
  });

  it("starts the page again after signing in with another device's link", async () => {
    const { controller, accounts, onJoined } = setup();
    await controller.signIn(
      cloudCodeText({ kind: 'device', server: SERVER, value: 'd'.repeat(43) }),
    );
    expect(onJoined).toHaveBeenCalledTimes(1);
    expect(accounts.account?.secret).toBe('d'.repeat(43));
  });

  it('stays signed out when the invite is wrong, and keeps the secret for a second try', async () => {
    const { controller, cloud, accounts, newSecret } = setup();
    await controller.signIn('hello');
    expect(controller.getSnapshot().problem).toBe('no-code');
    await controller.signIn(invite('0000-0000-0000-0000'));
    expect(controller.getSnapshot()).toMatchObject({ signedIn: false, problem: 'bad-invite' });
    expect(accounts.account).toBeNull();
    await controller.signIn(invite(cloud.invite));
    expect(newSecret).toHaveBeenCalledTimes(1);
  });

  it('does not use the invite up where the browser keeps nothing', async () => {
    const { controller, cloud, accounts } = setup();
    accounts.refuses = true;
    cloud.problem = 'server';
    await controller.signIn(invite(cloud.invite));
    expect(controller.getSnapshot().problem).toBe('not-kept');
  });

  it('signs out here, and leaves the copies', async () => {
    const { controller, cloud, accounts } = setup(new MemoryAccounts(signedIn('laptop')));
    controller.signOut();
    expect(accounts.account).toBeNull();
    expect(controller.getSnapshot().signedIn).toBe(false);
    expect(cloud.exists).toBe(true);
  });

  it('deletes the copies, or stays signed in if that failed', async () => {
    const { controller, cloud, accounts } = setup(new MemoryAccounts(signedIn('laptop')));
    cloud.problem = 'offline';
    await controller.deleteCopies();
    expect(controller.getSnapshot()).toMatchObject({ signedIn: true, problem: 'offline' });
    cloud.problem = null;
    await controller.deleteCopies();
    expect(cloud.exists).toBe(false);
    expect(accounts.account).toBeNull();
  });
});
