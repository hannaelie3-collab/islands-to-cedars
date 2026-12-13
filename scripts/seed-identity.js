import { MikroORM } from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
import { IdentitySeeder } from '../server/infrastructure/persistence/seeders/identity-seeder.js';
const orm = await MikroORM.init(config);
try { await new IdentitySeeder().run(orm.em.fork()); console.log('Identity lookup data seeded'); }
finally { await orm.close(true); }
