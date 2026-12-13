export class DomainEvent {
  constructor(type, aggregateId) { this.type = type; this.aggregateId = aggregateId; this.occurredAt = new Date(); Object.freeze(this); }
}
