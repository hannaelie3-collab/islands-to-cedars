import { RoleType } from './enums/role-type.js';
export const roles = Object.freeze([
  [1, 'admin', 'Administrator'], [2, 'booking', 'Booking Manager'], [3, 'store', 'Store Manager'],
  [4, 'accountant', 'Accountant'], [5, 'chef', 'Chef'], [6, 'cleaner', 'Cleaner'], [7, 'customer', 'Customer']
].map(([id, code, name]) => Object.freeze({ id, code, name })));
export const permissions = Object.freeze([
  [1,'identity.manage'], [2,'content.manage'], [3,'booking.manage'], [4,'catalog.manage'],
  [5,'workforce.manage'], [6,'store.manage'], [7,'order.manage'], [8,'payment.manage'],
  [9,'job.assigned.read'], [10,'job.assigned.update'], [11,'booking.own.manage'], [12,'order.own.manage'],
  [13,'profile.own.manage'], [14,'conversation.participate'], [15,'notification.own.read'], [16,'conversation.manage']
].map(([id, code]) => Object.freeze({ id, code, description: code })));
const common = [13,14,15];
export const grants = Object.freeze({
  [RoleType.ADMIN]: Object.freeze(permissions.map(p => p.id)),
  [RoleType.BOOKING]: Object.freeze([...common,3,4,5]),
  [RoleType.STORE]: Object.freeze([...common,6,7]),
  [RoleType.ACCOUNTANT]: Object.freeze([...common,8]),
  [RoleType.CHEF]: Object.freeze([...common,9,10]),
  [RoleType.CLEANER]: Object.freeze([...common,9,10]),
  [RoleType.CUSTOMER]: Object.freeze([...common,11,12])
});
