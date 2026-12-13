import {Entity} from '../../common/entity.js';

export class Permission extends Entity {
    constructor({id, code, description}) {
        super(id);
        this.code = code;
        this.description = description;
    }
}
