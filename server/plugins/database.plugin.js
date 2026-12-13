import fp from 'fastify-plugin';
import { MikroORM } from '@mikro-orm/mariadb';
import { RequestContext } from '@mikro-orm/core';
import config from '../../mikro-orm.config.js';

async function databasePlugin(app) {
    const orm = await MikroORM.init(config);

    app.addHook('onClose', async () => {
        await orm.close(true);
    });

    await orm.em.getConnection().execute('SELECT 1');

    app.decorate('orm', orm);

    app.addHook('onRequest', (request, reply, done) => {
        RequestContext.create(orm.em, done);
    });

    app.log.info('MariaDB connected successfully');
}

export default fp(databasePlugin, {
    name: 'database'
});