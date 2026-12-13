import {imageUrl} from '../media.js';
import {Entity} from '../common/entity.js';
export const kinds=['products','cuisines','categories','dishes','ingredients'];
export class CatalogItem extends Entity {
 constructor(kind,input,id){super(id);this.kind=kind;this.update(input);}
 update(input){
  const fail=()=>{throw Object.assign(new Error('Invalid catalog item'),{statusCode:400});};
  if(!kinds.includes(this.kind)||typeof input.name!=='string'||!input.name.trim()||input.name.length>150)fail();
  const {description='',active=true,parentId=null,ingredients=[],price=0,stock=0,madeToOrder=false}=input;
  if(typeof description!=='string'||description.length>4000||typeof active!=='boolean'||typeof madeToOrder!=='boolean'||!Number.isFinite(price)||price<0||price>999999||Math.abs(price*100-Math.round(price*100))>0.000001||!Number.isSafeInteger(stock)||stock<0||stock>2147483647||!Array.isArray(ingredients)||ingredients.some(x=>typeof x!=='string')||new Set(ingredients).size!==ingredients.length)fail();
  if(['categories','dishes'].includes(this.kind)?typeof parentId!=='string'||!parentId:parentId!==null)fail();
  if(this.kind!=='dishes'&&ingredients.length)fail();
  this.imageUrl=imageUrl(input.imageUrl,'catalog/'+this.kind);
  Object.assign(this,{name:input.name.trim(),description,active,parentId,ingredients,price,stock,madeToOrder,imageUrl:imageUrl(input.imageUrl,'catalog/'+this.kind)});
 }
}
