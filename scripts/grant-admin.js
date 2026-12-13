import { MikroORM } from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
import { User } from '../server/domain/identity/entities/user.js';
import { UserRole } from '../server/domain/identity/entities/user-role.js';
import { Role } from '../server/domain/identity/entities/role.js';
import { RoleType } from '../server/domain/identity/enums/role-type.js';
const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Usage: grant-admin.js email');
const orm = await MikroORM.init(config);
try {
  await orm.em.fork().transactional(async tx => {
    const user = await tx.findOneOrFail(User, { email });
    if (!user.isActive) throw new Error('User is suspended');
    if (!await tx.findOne(UserRole, { user: user.id, role: RoleType.ADMIN })) {
      const role = await tx.findOneOrFail(Role, RoleType.ADMIN);
      tx.persist(new UserRole({ user, role }));
    }
  });
  console.log('Administrator role granted');
} finally { await orm.close(true); }
