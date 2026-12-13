import { MikroORM } from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
import { CatalogSeeder } from '../server/infrastructure/persistence/seeders/catalog-seeder.js';
const orm = await MikroORM.init(config);
try { await new CatalogSeeder().run(orm.em.fork()); console.log('Catalog data seeded'); }
finally { await orm.close(true); }
