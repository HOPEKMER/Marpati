// Baileys 6 est un module CommonJS : on le charge avec require pour que tous les exports soient disponibles
import { createRequire } from 'module';
const B = createRequire(import.meta.url)('@whiskeysockets/baileys');
export const makeWASocket = B.default || B;
export const Browsers = B.Browsers || { ubuntu: b => ['Ubuntu', b, '22.04.4'] };
export const { initAuthCreds, BufferJSON, proto, DisconnectReason, fetchLatestBaileysVersion } = B;
