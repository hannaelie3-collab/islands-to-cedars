import {EntitySchema} from '@mikro-orm/core';
import {User} from '../../../../domain/identity/entities/user.js';

const date = {type: 'datetime'};
export const UserMapping = new EntitySchema({
    class: User, tableName: 'users',
    properties: {
        id: {type: 'uuid', primary: true},
        email: {type: 'string', length: 254, unique: true},
        name: {type: 'string', length: 150},
        status: {type: 'number', columnType: 'tinyint', unsigned: true},
        createdAt: date,
        updatedAt: date
    }
});
