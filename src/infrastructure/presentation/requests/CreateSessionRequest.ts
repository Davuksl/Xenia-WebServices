export interface CreateSessionRequest {
  xuid: string;
  title: string;
  mediaId: string;
  version: string;
  sessionId: string;
  flags: number;
  publicSlotsCount: number;
  privateSlotsCount: number;
  hostAddress: string;
  macAddress: string;
  steamId?: string;
  port: number;
  xlast_src?: string;
  // Relay support
  relayIp?: string;
  relayPort?: number;
  relayToken?: string;
}
