import test from 'node:test';
import assert from 'node:assert/strict';
import {validateUserChange} from '../../server/application/identity/manage-users.js';
const base={actorId:'a',targetId:'b',active:true,roles:['customer'],activeAdmins:2,wasActiveAdmin:true};
test('allows changing another administrator when one remains',()=>assert.doesNotThrow(()=>validateUserChange(base)));
test('protects last active administrator',()=>assert.throws(()=>validateUserChange({...base,activeAdmins:1}),{statusCode:409}));
test('protects own administrator access',()=>assert.throws(()=>validateUserChange({...base,targetId:'a'}),{statusCode:409}));
test('rejects invalid role, duplicate roles and invalid status',()=>{for(const change of [{roles:['root']},{roles:['customer','customer']},{active:'false'},{roles:[]}])assert.throws(()=>validateUserChange({...base,...change}),{statusCode:400});});
test('protects last administrator from suspension even with role retained',()=>assert.throws(()=>validateUserChange({...base,roles:['admin'],active:false,activeAdmins:1}),{statusCode:409}));
