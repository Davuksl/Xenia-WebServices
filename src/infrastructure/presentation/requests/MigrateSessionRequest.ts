import { ApiProperty } from '@nestjs/swagger';

export class MigrateSessionRequest {
  @ApiProperty()
  xuid: string;
  @ApiProperty()
  hostAddress: string;
  @ApiProperty()
  macAddress: string;
  @ApiProperty({ required: false })
  steamId?: string;
  @ApiProperty()
  port: number;
}
