import {Migration} from '@mikro-orm/migrations';
export class Migration20261213190000 extends Migration {async up(){this.addSql('alter table `catalog_items` add `image_url` varchar(255) null;');}async down(){this.addSql('alter table `catalog_items` drop column `image_url`;');}}
