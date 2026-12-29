import { Game } from './core/Game.js';

const canvas = document.getElementById('scene');
const status = document.getElementById('boot-status');

async function main() {
  try {
    const game = new Game(canvas);
    await game.boot();
  } catch (err) {
    console.error(err);
    if (status) status.textContent = `Failed to start: ${err.message}`;
  }
}

main();
