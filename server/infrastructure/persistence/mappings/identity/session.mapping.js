import {User} from '../../../../domain/identity/entities/user.js';
import {EntitySchema} from '@mikro-orm/core';
import {Session} from '../../../../domain/identity/entities/session.js';

const date = {type: 'datetime'};
const relation = entity => ({kind: 'm:1', entity, deleteRule: 'restrict'});
export const SessionMapping = new EntitySchema({
    class: Session, tableName: 'sessions',
    properties: {
        id: {type: 'uuid', primary: true},
        user: relation(() => User),
        tokenHash: {type: 'string', length: 64, unique: true, hidden: true},
        createdAt: date,
        expiresAt: date,
        revokedAt: {...date, nullable: true}
    }
});
