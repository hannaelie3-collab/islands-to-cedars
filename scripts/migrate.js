import { MikroORM } from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
const action = process.argv[2];
if (!['create', 'up', 'list'].includes(action)) throw new Error('Expected create, up or list');
const orm = await MikroORM.init(config);
try {
  const migrator = orm.migrator;
  if (action === 'create') console.log(await migrator.create());
  if (action === 'up') console.log(await migrator.up());
  if (action === 'list') console.log(await migrator.getPending());
} finally { await orm.close(true); }
