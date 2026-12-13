import { randomUUID } from 'node:crypto';
export class Entity {
  constructor(id = randomUUID()) { this.id = id; }
  equals(other) { return other?.constructor === this.constructor && other.id === this.id; }
}
