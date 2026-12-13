import {EntitySchema} from '@mikro-orm/core';
import {UserRole} from '../../../../domain/identity/entities/user-role.js';
import {User} from '../../../../domain/identity/entities/user.js';
import {Role} from '../../../../domain/identity/entities/role.js';

const date = {type: 'datetime'};

const relation = entity => ({
    kind: 'm:1',
    entity,
    deleteRule: 'restrict'
});

export const UserRoleMapping = new EntitySchema({
    class: UserRole,
    tableName: 'user_roles',

    properties: {
        id: {type: 'uuid', primary: true},
        user: relation(() => User),
        role: relation(() => Role),
        assignedBy: {
            ...relation(() => User),
            nullable: true
        },
        createdAt: date
    },

    uniques: [
        {properties: ['user', 'role']}
    ]
});