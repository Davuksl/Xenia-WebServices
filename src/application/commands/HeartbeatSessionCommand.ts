import Session from 'src/domain/aggregates/Session';

export class HeartbeatSessionCommand {
  constructor(public readonly session: Session) {}
}
