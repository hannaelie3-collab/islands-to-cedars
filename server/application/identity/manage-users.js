export function validateUserChange({ actorId, targetId, active, roles, activeAdmins, wasActiveAdmin }) {
  const allowed = ['admin','booking','store','accountant','chef','cleaner','customer'];
  if (typeof active !== 'boolean' || !Array.isArray(roles) || !roles.length || roles.some(r => !allowed.includes(r)) || new Set(roles).size !== roles.length) throw Object.assign(new Error('Invalid account settings'), {statusCode:400});
  if (actorId === targetId && (!active || !roles.includes('admin'))) throw Object.assign(new Error('Cannot remove your own administrator access'), {statusCode:409});
  if (wasActiveAdmin && (!active || !roles.includes('admin')) && activeAdmins <= 1) throw Object.assign(new Error('Last active administrator'), {statusCode:409});
}
