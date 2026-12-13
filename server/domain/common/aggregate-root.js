import { Entity } from './entity.js';
// Events are transient, not persisted or automatically published.
const events = new WeakMap();
export class AggregateRoot extends Entity {
  record(event) { const list = events.get(this) ?? []; list.push(event); events.set(this, list); }
  pullEvents() { const list = events.get(this) ?? []; events.delete(this); return list; }
}
