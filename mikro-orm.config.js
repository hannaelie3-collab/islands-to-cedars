import { defineConfig } from '@mikro-orm/mariadb';
import { Migrator } from '@mikro-orm/migrations';

export default defineConfig({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    dbName: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    entities: [],

    discovery: {
        warnWhenNoEntities: false
    },

    pool: {
        min: Number(process.env.DB_POOL_MIN),
        max: Number(process.env.DB_POOL_MAX)
    },

    extensions: [Migrator],

    migrations: {
        path: './server/database/migrations',
        emit: 'js'
    },

    seeder: {
        path: './server/database/seeders',
        emit: 'js'
    },

    timezone: '+00:00',

    debug: process.env.NODE_ENV === 'development'
});