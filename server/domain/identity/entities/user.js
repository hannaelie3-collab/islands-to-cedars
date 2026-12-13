import {AggregateRoot} from '../../common/aggregate-root.js';
import {DomainError} from '../../common/domain-error.js';
import {Email} from '../value-objects/email.js';
import {UserStatus} from '../enums/user-status.js';
import {UserRegistered} from '../events/user-registered.js';

export class User extends AggregateRoot {
    constructor({email, name}) {
        super();
        this.email = new Email(email).value;
        this.rename(name);
        this.status = UserStatus.ACTIVE;
        this.createdAt = this.updatedAt = new Date();
        this.record(new UserRegistered(this.id));
    }

    rename(name) {
        const value = String(name ?? '').trim();
        if (!value || value.length > 150) throw new DomainError('INVALID_NAME', 'Name must contain 1–150 characters');
        this.name = value;
        this.updatedAt = new Date();
    }

    suspend() {
        this.status = UserStatus.SUSPENDED;
        this.updatedAt = new Date();
    }

    activate() {
        this.status = UserStatus.ACTIVE;
        this.updatedAt = new Date();
    }

    get isActive() {
        return this.status === UserStatus.ACTIVE;
    }
}
