// Baileys 6 est un module CommonJS : on le charge avec require pour que tous les exports soient disponibles
import { createRequire } from 'module';
const B = createRequire(import.meta.url)('@whiskeysockets/baileys');
export const makeWASocket = B.default || B;
export const { initAuthCreds, BufferJSON, proto, DisconnectReason, fetchLatestBaileysVersion } = B;
