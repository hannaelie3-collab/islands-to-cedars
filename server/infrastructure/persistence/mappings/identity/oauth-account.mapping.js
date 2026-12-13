import {User} from '../../../../domain/identity/entities/user.js';
import { EntitySchema } from '@mikro-orm/core';
import { OAuthAccount } from '../../../../domain/identity/entities/oauth-account.js';
const date = { type: 'datetime' };
const relation = entity => ({ kind: 'm:1', entity, deleteRule: 'restrict' });
export const OAuthAccountMapping = new EntitySchema({
  class: OAuthAccount, tableName: 'oauth_accounts',
  properties: { id: { type: 'uuid', primary: true }, user: relation(() => User), provider: { type: 'number', columnType: 'tinyint', unsigned: true }, subject: { type: 'string', length: 255 }, createdAt: date },
  uniques: [['provider', 'subject'], ['user', 'provider']] .map(properties => ({ properties }))
});
