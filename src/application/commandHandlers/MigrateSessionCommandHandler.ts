import { ConflictException, ConsoleLogger, Inject } from '@nestjs/common';
import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import Session from 'src/domain/aggregates/Session';
import ISessionRepository, {
  ISessionRepositorySymbol,
} from 'src/domain/repositories/ISessionRepository';
import { MigrateSessionCommand } from '../commands/MigrateSessionCommand';

@CommandHandler(MigrateSessionCommand)
export class MigrateSessionCommandHandler implements ICommandHandler<MigrateSessionCommand> {
  constructor(
    @Inject(ISessionRepositorySymbol)
    private repository: ISessionRepository,
    private readonly logger: ConsoleLogger,
  ) {
    logger.setContext(MigrateSessionCommand.name);
  }

  async execute(command: MigrateSessionCommand) {
    this.logger.verbose(`Migration requested for ${command.sessionId.value}`);

    const session = await this.repository.findSession(
      command.titleId,
      command.sessionId,
    );

    if (!session) {
      return undefined;
    }

    if (session.migration) {
      return await this.repository.findSession(
        command.titleId,
        session.migration,
      );
    }

    // Minecraft elects itself host even on a failed join. A guest timeout
    // must not remove the lobby that the original host is still renewing.
    if (session.deleted) return undefined;
    if (session.steamId && session.titleId.value === 0x584111f7 &&
        await this.repository.hasLiveHost(session)) {
      throw new ConflictException('The Steam host is still active');
    }

    const newSession = Session.createMigration({
      ownerHash: command.ownerHash,
      shortLease: command.shortLease,
      session,
      xuid: command.xuid,
      hostAddress: command.hostAddress,
      macAddress: command.macAddress,
      steamId: command.steamId,
      port: command.port,
    });

    session.delete();

    await this.repository.save(newSession);
    await this.repository.save(session);

    return newSession;
  }
}
