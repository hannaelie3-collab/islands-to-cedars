import { Seeder } from '@mikro-orm/seeder';
import { Role } from '../../../domain/identity/entities/role.js';
import { Permission } from '../../../domain/identity/entities/permission.js';
import { RolePermission } from '../../../domain/identity/entities/role-permission.js';
import { roles, permissions, grants } from '../../../domain/identity/permissions.js';
export class IdentitySeeder extends Seeder {
  async run(em) {
    await em.transactional(async tx => {
      for (const role of roles) await tx.upsert(Role, role);
      for (const permission of permissions) await tx.upsert(Permission, permission);
      for (const role of roles) {
        for (const permissionId of grants[role.id]) {
          const existing = await tx.findOne(RolePermission, { role: role.id, permission: permissionId });
          if (!existing) tx.persist(new RolePermission({ role: tx.getReference(Role, role.id), permission: tx.getReference(Permission, permissionId) }));
        }
      }
      await tx.flush();
    });
  }
}
