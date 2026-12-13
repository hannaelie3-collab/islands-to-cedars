import { Migration } from '@mikro-orm/migrations';

export class Migration20261213124602 extends Migration {

  name = 'Migration20261213124602';

  async up() {
    this.addSql(`create table \`permissions\` (\`id\` smallint unsigned not null, \`code\` varchar(100) not null, \`description\` varchar(255) not null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`permissions\` add unique \`permissions_code_unique\` (\`code\`);`);

    this.addSql(`create table \`roles\` (\`id\` smallint unsigned not null, \`code\` varchar(40) not null, \`name\` varchar(100) not null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`roles\` add unique \`roles_code_unique\` (\`code\`);`);

    this.addSql(`create table \`role_permissions\` (\`id\` varchar(36) not null, \`role_id\` smallint unsigned not null, \`permission_id\` smallint unsigned not null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`role_permissions\` add index \`role_permissions_role_id_index\` (\`role_id\`);`);
    this.addSql(`alter table \`role_permissions\` add index \`role_permissions_permission_id_index\` (\`permission_id\`);`);
    this.addSql(`alter table \`role_permissions\` add unique \`role_permissions_role_id_permission_id_unique\` (\`role_id\`, \`permission_id\`);`);

    this.addSql(`create table \`users\` (\`id\` varchar(36) not null, \`email\` varchar(254) not null, \`name\` varchar(150) not null, \`status\` tinyint unsigned not null, \`created_at\` datetime not null, \`updated_at\` datetime not null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`users\` add unique \`users_email_unique\` (\`email\`);`);

    this.addSql(`create table \`sessions\` (\`id\` varchar(36) not null, \`user_id\` varchar(36) not null, \`token_hash\` varchar(64) not null, \`created_at\` datetime not null, \`expires_at\` datetime not null, \`revoked_at\` datetime null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`sessions\` add index \`sessions_user_id_index\` (\`user_id\`);`);
    this.addSql(`alter table \`sessions\` add unique \`sessions_token_hash_unique\` (\`token_hash\`);`);

    this.addSql(`create table \`oauth_accounts\` (\`id\` varchar(36) not null, \`user_id\` varchar(36) not null, \`provider\` tinyint unsigned not null, \`subject\` varchar(255) not null, \`created_at\` datetime not null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`oauth_accounts\` add index \`oauth_accounts_user_id_index\` (\`user_id\`);`);
    this.addSql(`alter table \`oauth_accounts\` add unique \`oauth_accounts_provider_subject_unique\` (\`provider\`, \`subject\`);`);
    this.addSql(`alter table \`oauth_accounts\` add unique \`oauth_accounts_user_id_provider_unique\` (\`user_id\`, \`provider\`);`);

    this.addSql(`create table \`user_roles\` (\`id\` varchar(36) not null, \`user_id\` varchar(36) not null, \`role_id\` smallint unsigned not null, \`assigned_by_id\` varchar(36) null, \`created_at\` datetime not null, primary key (\`id\`)) default character set utf8mb4 engine = InnoDB;`);
    this.addSql(`alter table \`user_roles\` add index \`user_roles_user_id_index\` (\`user_id\`);`);
    this.addSql(`alter table \`user_roles\` add index \`user_roles_role_id_index\` (\`role_id\`);`);
    this.addSql(`alter table \`user_roles\` add index \`user_roles_assigned_by_id_index\` (\`assigned_by_id\`);`);
    this.addSql(`alter table \`user_roles\` add unique \`user_roles_user_id_role_id_unique\` (\`user_id\`, \`role_id\`);`);

    this.addSql(`alter table \`role_permissions\` add constraint \`role_permissions_role_id_foreign\` foreign key (\`role_id\`) references \`roles\` (\`id\`) on delete restrict;`);
    this.addSql(`alter table \`role_permissions\` add constraint \`role_permissions_permission_id_foreign\` foreign key (\`permission_id\`) references \`permissions\` (\`id\`) on delete restrict;`);

    this.addSql(`alter table \`sessions\` add constraint \`sessions_user_id_foreign\` foreign key (\`user_id\`) references \`users\` (\`id\`) on delete restrict;`);

    this.addSql(`alter table \`oauth_accounts\` add constraint \`oauth_accounts_user_id_foreign\` foreign key (\`user_id\`) references \`users\` (\`id\`) on delete restrict;`);

    this.addSql(`alter table \`user_roles\` add constraint \`user_roles_user_id_foreign\` foreign key (\`user_id\`) references \`users\` (\`id\`) on delete restrict;`);
    this.addSql(`alter table \`user_roles\` add constraint \`user_roles_role_id_foreign\` foreign key (\`role_id\`) references \`roles\` (\`id\`) on delete restrict;`);
    this.addSql(`alter table \`user_roles\` add constraint \`user_roles_assigned_by_id_foreign\` foreign key (\`assigned_by_id\`) references \`users\` (\`id\`) on delete restrict;`);
  }

  async down() {
    this.addSql(`alter table \`role_permissions\` drop foreign key \`role_permissions_permission_id_foreign\`;`);
    this.addSql(`alter table \`role_permissions\` drop foreign key \`role_permissions_role_id_foreign\`;`);
    this.addSql(`alter table \`user_roles\` drop foreign key \`user_roles_role_id_foreign\`;`);
    this.addSql(`alter table \`sessions\` drop foreign key \`sessions_user_id_foreign\`;`);
    this.addSql(`alter table \`oauth_accounts\` drop foreign key \`oauth_accounts_user_id_foreign\`;`);
    this.addSql(`alter table \`user_roles\` drop foreign key \`user_roles_user_id_foreign\`;`);
    this.addSql(`alter table \`user_roles\` drop foreign key \`user_roles_assigned_by_id_foreign\`;`);

    this.addSql(`drop table if exists \`permissions\`;`);
    this.addSql(`drop table if exists \`roles\`;`);
    this.addSql(`drop table if exists \`role_permissions\`;`);
    this.addSql(`drop table if exists \`users\`;`);
    this.addSql(`drop table if exists \`sessions\`;`);
    this.addSql(`drop table if exists \`oauth_accounts\`;`);
    this.addSql(`drop table if exists \`user_roles\`;`);
  }

}
