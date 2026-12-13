import {Entity} from '../../common/entity.js';

export class RolePermission extends Entity {
    constructor({role, permission}) {
        super();
        this.role = role;
        this.permission = permission;
    }
}
