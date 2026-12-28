// Builds the site and serves it to a phone on the same network: `pnpm preview:phone [address]`.
// Safer than `pnpm dev --host`: it serves the production build, not the dev server with the source; it runs on the e2e
// tests' fake services and fake secrets, never the real ones; and it listens on one private address, not on every
// interface. Everyone on that network can still open it, so stop it when you're done.

import { spawn, spawnSync } from 'node:child_process';
import { BlockList, isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { E2E_SERVER_ENV } from '../tests/helpers/e2e-env.ts';
import { FAKE_WALLABAG } from '../tests/helpers/fake-services/fixture.ts';

const PORT = 4173;

/** Wi-Fi and Ethernet on Linux and macOS; not Docker's bridges or a VPN. */
const LAN_INTERFACE = /^(?:en|eth|wl)/;

const privateAddresses = new BlockList();
privateAddresses.addSubnet('10.0.0.0', 8);
privateAddresses.addSubnet('172.16.0.0', 12);
privateAddresses.addSubnet('192.168.0.0', 16);
// Tailscale's range
privateAddresses.addSubnet('100.64.0.0', 10);

/** The address to listen on: `requested`, or the only Wi-Fi or Ethernet one. Throws unless it's this machine's and private. */
export function pickAddress(interfaces, requested) {
  const usable = Object.entries(interfaces).flatMap(([name, addresses]) =>
    addresses
      .filter(({ address, internal }) => !internal && isIPv4(address) && privateAddresses.check(address))
      .map(({ address }) => ({ name, address })),
  );
  const matches = usable.filter(({ name, address }) => (requested ? address === requested : LAN_INTERFACE.test(name)));
  if (matches.length === 1) return matches[0].address;
  const choices = usable.map(({ name, address }) => `  ${address} (${name})`).join('\n') || '  none';
  const problem = requested ? `${requested} is not a private address of this machine.` : `Found ${matches.length} Wi-Fi or Ethernet addresses.`;
  throw new Error(`${problem} Pass one of these, as in \`pnpm preview:phone <address>\`:\n${choices}`);
}

function main() {
  let address;
  try {
    address = pickAddress(networkInterfaces(), process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  const options = { env: { ...process.env, ...E2E_SERVER_ENV }, stdio: 'inherit' };
  const vite = (...args) => ['pnpm', ['exec', 'vite', ...args], options];
  console.log('Building with the test content...');
  if (spawnSync(...vite('build')).status !== 0) {
    process.exitCode = 1;
    return;
  }

  const servers = [
    spawn(process.execPath, ['tests/helpers/fake-services/server.mjs', `${FAKE_WALLABAG.port}`], options),
    spawn(...vite('preview', '--host', address, '--port', `${PORT}`, '--strictPort')),
  ];
  const stop = () => {
    for (const server of servers) server.kill();
  };
  for (const server of servers) server.on('exit', stop);
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
  console.log(`\nOn your phone, on the same network: http://${address}:${PORT}/\nPress Ctrl+C to stop.\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
