export class ValueObject {
  equals(other) { return other?.constructor === this.constructor && this.value === other.value; }
}
