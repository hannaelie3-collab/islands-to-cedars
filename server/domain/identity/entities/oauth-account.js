import {Entity} from '../../common/entity.js';
import {DomainError} from '../../common/domain-error.js';
import {AuthProvider} from '../enums/auth-provider.js';

export class OAuthAccount extends Entity {
    constructor({user, subject}) {
        super();
        if (typeof subject !== 'string' || !subject.trim() || subject.length > 255) throw new DomainError('INVALID_SUBJECT', 'Invalid provider subject');
        this.user = user;
        this.provider = AuthProvider.GOOGLE;
        this.subject = subject;
        this.createdAt = new Date();
    }
}
