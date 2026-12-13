import { EntitySchema } from '@mikro-orm/core';
import { Permission } from '../../../../domain/identity/entities/permission.js';

export const PermissionMapping = new EntitySchema({
  class: Permission, tableName: 'permissions',
  properties: { id: { type: 'number', columnType: 'smallint', unsigned: true, primary: true, autoincrement: false }, code: { type: 'string', length: 100, unique: true }, description: { type: 'string', length: 255 } }
});
