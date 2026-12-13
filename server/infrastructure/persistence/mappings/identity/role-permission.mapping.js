import {Role} from '../../../../domain/identity/entities/role.js';
import {Permission} from '../../../../domain/identity/entities/permission.js';
import {EntitySchema} from '@mikro-orm/core';
import {RolePermission} from '../../../../domain/identity/entities/role-permission.js';

const relation = entity => ({kind: 'm:1', entity, deleteRule: 'restrict'});
export const RolePermissionMapping = new EntitySchema({
    class: RolePermission, tableName: 'role_permissions',
    properties: {id: {type: 'uuid', primary: true}, role: relation(() => Role), permission: relation(() => Permission)},
    uniques: [['role', 'permission']].map(properties => ({properties}))
});
