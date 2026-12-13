export class AuthorizationService {
  constructor(identityRepository) { this.identityRepository = identityRepository; }
  async allows(userId, permission) {
    const user = await this.identityRepository.findUser(userId);
    if (!user?.isActive) return false;
    return (await this.identityRepository.permissionsFor(userId)).includes(permission);
  }
}
