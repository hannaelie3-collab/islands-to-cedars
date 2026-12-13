import { User } from '../../../domain/identity/entities/user.js';
import { UserRole } from '../../../domain/identity/entities/user-role.js';
import { RolePermission } from '../../../domain/identity/entities/role-permission.js';
export class IdentityRepository {
  constructor(em) { this.em = em; }
  findUser(id) { return this.em.findOne(User, id); }
  async permissionsFor(userId) {
    const assignments = await this.em.find(UserRole, { user: userId }, { populate: ['role'] });
    const roleIds = assignments.map(a => a.role.id);
    if (!roleIds.length) return [];
    const grants = await this.em.find(RolePermission, { role: { $in: roleIds } }, { populate: ['permission'] });
    return [...new Set(grants.map(g => g.permission.code))];
  }
}
