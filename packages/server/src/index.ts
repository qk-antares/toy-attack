import path from 'path';
import { createGameServer } from './app';

const PORT = Number(process.env.PORT || 3000);
const DATA_FILE = process.env.TOY_ATTACK_DATA_FILE || path.resolve(__dirname, '../data/world-state.json');

const { server } = createGameServer(DATA_FILE);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Toy Attack Server] Listening on http://0.0.0.0:${PORT}`);
  console.log(`[Toy Attack Server] World state file: ${DATA_FILE}`);
});
