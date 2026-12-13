import {EntitySchema} from '@mikro-orm/core';
import {CommerceRecord} from '../../../../domain/commerce.js';
export const commerceMappings=[new EntitySchema({class:CommerceRecord,tableName:'commerce_records',properties:{id:{type:'uuid',primary:true},owner:{type:'uuid',index:true},kind:{type:'string',length:20,index:true},data:{type:'json'},createdAt:{type:'datetime'}}})];
