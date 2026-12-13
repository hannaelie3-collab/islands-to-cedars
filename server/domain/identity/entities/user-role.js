import {Entity} from '../../common/entity.js';

export class UserRole extends Entity {
    constructor({user, role, assignedBy = null}) {
        super();
        this.user = user;
        this.role = role;
        this.assignedBy = assignedBy;
        this.createdAt = new Date();
    }
}
