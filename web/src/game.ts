// The game's page: opens the lobby, which starts the matches.
import { startLobby } from './lobby/lobby.ts';
import { playMatch } from './match/match.ts';

startLobby((only) => { void playMatch(only); });
