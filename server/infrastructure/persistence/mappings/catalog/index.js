import {EntitySchema} from '@mikro-orm/core';
import {CatalogItem} from '../../../../domain/catalog/item.js';
export const catalogMappings=[new EntitySchema({class:CatalogItem,tableName:'catalog_items',properties:{id:{type:'uuid',primary:true},kind:{type:'string',length:20},name:{type:'string',length:150},description:{type:'text'},active:{type:'boolean'},parentId:{type:'uuid',nullable:true},ingredients:{type:'json'},price:{type:'number',columnType:'decimal(10,2)'},stock:{type:'integer'},madeToOrder:{type:'boolean'},imageUrl:{type:'string',length:255,nullable:true}}})];
