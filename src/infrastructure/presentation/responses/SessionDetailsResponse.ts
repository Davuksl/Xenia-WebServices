export interface SessionDetailsResponse {
  id: string;
  flags: number;
  hostAddress: string;
  port: number;
  macAddress: string;
  steamId?: string;
  publicSlotsCount: number;
  privateSlotsCount: number;
  openPublicSlotsCount: number;
  openPrivateSlotsCount: number;
  filledPublicSlotsCount: number;
  filledPrivateSlotsCount: number;
  players: { xuid: string }[];
}
