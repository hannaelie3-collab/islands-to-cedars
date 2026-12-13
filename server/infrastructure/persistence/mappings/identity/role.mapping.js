import {EntitySchema} from '@mikro-orm/core';
import {Role} from '../../../../domain/identity/entities/role.js';

export const RoleMapping = new EntitySchema({
    class: Role, tableName: 'roles',
    properties: {
        id: {type: 'number', columnType: 'smallint', unsigned: true, primary: true, autoincrement: false},
        code: {type: 'string', length: 40, unique: true},
        name: {type: 'string', length: 100}
    }
});
