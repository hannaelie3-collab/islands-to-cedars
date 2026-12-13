import { DomainEvent } from '../../common/domain-event.js';
export class UserRegistered extends DomainEvent { constructor(id) { super('identity.user-registered', id); } }
