import {Migration} from '@mikro-orm/migrations';
export class Migration20261213160000 extends Migration {
 async up(){this.addSql('create table `catalog_items` (`id` varchar(36) not null, `kind` varchar(20) not null, `name` varchar(150) not null, `description` text not null, `active` tinyint(1) not null, `parent_id` varchar(36) null, `ingredients` json not null, `price` decimal(10,2) not null, `stock` int not null, `made_to_order` tinyint(1) not null, primary key (`id`)) default character set utf8mb4 engine = InnoDB;');}
 async down(){this.addSql('drop table `catalog_items`;');}
}
