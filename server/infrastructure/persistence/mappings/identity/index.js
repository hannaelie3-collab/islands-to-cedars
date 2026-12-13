import {UserMapping} from './user.mapping.js';
import {RoleMapping} from './role.mapping.js';
import {PermissionMapping} from './permission.mapping.js';
import {UserRoleMapping} from './user-role.mapping.js';
import {RolePermissionMapping} from './role-permission.mapping.js';
import {OAuthAccountMapping} from './oauth-account.mapping.js';
import {SessionMapping} from './session.mapping.js';

export const identityMappings = [UserMapping, RoleMapping, PermissionMapping, UserRoleMapping, RolePermissionMapping, OAuthAccountMapping, SessionMapping];
