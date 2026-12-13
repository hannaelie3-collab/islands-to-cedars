import { ValueObject } from '../../common/value-object.js';
import { DomainError } from '../../common/domain-error.js';
export class Email extends ValueObject {
  constructor(value) { super(); this.value = String(value ?? '').trim().toLowerCase();
    if (this.value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.value)) throw new DomainError('INVALID_EMAIL', 'Invalid email address');
    Object.freeze(this);
  }
}
