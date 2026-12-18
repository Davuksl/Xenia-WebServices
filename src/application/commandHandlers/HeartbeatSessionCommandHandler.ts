import { Inject } from '@nestjs/common';
import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import ISessionRepository, {
  ISessionRepositorySymbol,
} from 'src/domain/repositories/ISessionRepository';
import { HeartbeatSessionCommand } from '../commands/HeartbeatSessionCommand';

// TODO(Adrian): Deprecate once we can detect user logoff better.
@CommandHandler(HeartbeatSessionCommand)
export class HeartbeatSessionCommandHandler implements ICommandHandler<HeartbeatSessionCommand> {
  constructor(
    @Inject(ISessionRepositorySymbol)
    private repository: ISessionRepository,
  ) {}

  async execute(command: HeartbeatSessionCommand) {
    return this.repository.touch(command.session);
  }
}
