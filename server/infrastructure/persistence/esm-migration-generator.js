import { MigrationGenerator } from '@mikro-orm/migrations';

export class ESMMigrationGenerator extends MigrationGenerator {

    generateMigrationFile(className, diff) {
        let ret = `import { Migration } from '@mikro-orm/migrations';\n\n`;

        ret += `export class ${className} extends Migration {\n\n`;
        ret += `  name = '${className}';\n\n`;

        ret += `  async up() {\n`;
        diff.up.forEach(sql => {
            ret += this.createStatement(sql, 4);
        });
        ret += `  }\n\n`;

        if (diff.down.length > 0) {
            ret += `  async down() {\n`;
            diff.down.forEach(sql => {
                ret += this.createStatement(sql, 4);
            });
            ret += `  }\n\n`;
        }

        ret += `}\n`;

        return ret;
    }
}