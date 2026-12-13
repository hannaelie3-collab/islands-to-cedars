import {commerceMappings} from "./server/infrastructure/persistence/mappings/commerce/index.js";
import {catalogMappings} from "./server/infrastructure/persistence/mappings/catalog/index.js";
import { defineConfig } from '@mikro-orm/mariadb';
import { identityMappings } from './server/infrastructure/persistence/mappings/identity/index.js';
import { Migrator } from '@mikro-orm/migrations';
import { ESMMigrationGenerator } from './server/infrastructure/persistence/esm-migration-generator.js';

export default defineConfig({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    dbName: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    entities: [...identityMappings,...catalogMappings,...commerceMappings],

    pool: {
        min: Number(process.env.DB_POOL_MIN),
        max: Number(process.env.DB_POOL_MAX)
    },

    extensions: [Migrator],

    migrations: {
        path: './server/infrastructure/persistence/migrations',
        emit: 'js',
        generator: ESMMigrationGenerator
    },

    seeder: {
        path: './server/infrastructure/persistence/seeders',
        emit: 'js'
    },

    timezone: '+00:00',

    debug: process.env.NODE_ENV === 'development'
});
