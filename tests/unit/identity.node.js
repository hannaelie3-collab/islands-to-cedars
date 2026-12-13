import { test } from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../../server/domain/identity/entities/user.js';
import { Session } from '../../server/domain/identity/entities/session.js';
import { AuthorizationService } from '../../server/application/identity/authorization-service.js';
import { grants } from '../../server/domain/identity/permissions.js';
test('user normalizes email, records registration, suspends and activates', () => {
  const user = new User({ name: ' Alice ', email: ' ALICE@example.com ' });
  assert.equal(user.email, 'alice@example.com'); assert.equal(user.name, 'Alice');
  assert.equal(user.pullEvents()[0].aggregateId, user.id); assert.equal(user.pullEvents().length, 0);
  user.suspend(); assert.equal(user.isActive, false); user.activate(); assert.equal(user.isActive, true);
  assert.throws(() => new User({ name: 'Alice', email: 'bad' }));
});
test('session expires and revokes', () => {
  const session = new Session({ user: {}, tokenHash: 'a'.repeat(64), expiresAt: new Date(Date.now()+60000) });
  assert.equal(session.isActive(), true); assert.equal(session.isActive(session.expiresAt), false); session.revoke(); assert.equal(session.isActive(), false);
});
test('authorization denies suspended users and unknown permissions', async () => {
  const user = new User({ name: 'Alice', email: 'alice@example.com' });
  const service = new AuthorizationService({ findUser: async () => user, permissionsFor: async () => ['profile.own.manage'] });
  assert.equal(await service.allows(user.id, 'profile.own.manage'), true);
  assert.equal(await service.allows(user.id, 'identity.manage'), false); user.suspend();
  assert.equal(await service.allows(user.id, 'profile.own.manage'), false); assert.ok(!grants[7].includes(1));
});
