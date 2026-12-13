import {AggregateRoot} from '../../common/aggregate-root.js';
import {DomainError} from '../../common/domain-error.js';

export class Session extends AggregateRoot {
    constructor({user, tokenHash, expiresAt}) {
        super();
        this.user = user;
        this.createdAt = new Date();
        this.revokedAt = null;
        if (!/^[a-f0-9]{64}$/.test(tokenHash) || !(expiresAt instanceof Date) || !Number.isFinite(+expiresAt) || expiresAt <= this.createdAt) throw new DomainError('INVALID_SESSION', 'Invalid session hash or expiry');
        this.tokenHash = tokenHash;
        this.expiresAt = expiresAt;
    }

    isActive(now = new Date()) {
        return this.revokedAt === null && now < this.expiresAt;
    }

    revoke(now = new Date()) {
        this.revokedAt ??= now;
    }
}
