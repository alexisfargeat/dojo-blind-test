import { getUsersSavedTracks } from '../spotify/api';
import {
  checkToken,
  createSpotifyApiSource,
} from './spotifyApiCommon';
import type { TrackSource } from './types';

// Stratégie 2 : même API officielle, mais via le client typé généré par orval
// depuis openapi.json (`npx orval`, voir orval.config.ts). Nécessite aussi un token.
export const orvalSource = (token: string): TrackSource =>
  createSpotifyApiSource('API Spotify (client orval)', async () => {
    checkToken(token);
    const res = (await getUsersSavedTracks({limit: 50}, {headers: {Authorization: 'Bearer ' + token}})).data;

    console.log(res);

    if ('status' in res) {
        throw new Error(`Fetching tracks failed with status ${res.status}`);
    }

    if ('items' in res) {
      return res.items.map(t => t.track).filter(t => t !== undefined).map(t => ({
        id: t.id!,
        name: t.name!,
        artists: t.artists?.join(", ") ?? "",
        coverUrl: t.album?.images?.[0]?.url ?? null,
        previewUrl: t.preview_url ?? null,
        isrc: t.external_ids?.isrc,
      }));
    }

    return [];
  });
