import {AggregateRoot} from '../../common/aggregate-root.js';

export class Role extends AggregateRoot {
    constructor({id, code, name}) {
        super(id);
        this.code = code;
        this.name = name;
    }
}
