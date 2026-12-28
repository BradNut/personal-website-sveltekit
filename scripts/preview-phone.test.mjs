import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pickAddress } from './preview-phone.mjs';

const at = (address, internal = false) => ({ address, internal });
const LAPTOP = {
  lo: [at('127.0.0.1', true), at('::1', true)],
  wlp0s20f3: [at('192.168.1.103'), at('fe80::1')],
  docker0: [at('172.17.0.1')],
  proton0: [at('10.2.0.2')],
};

describe('pickAddress', () => {
  it('picks the Wi-Fi address, not the VPN or Docker one', () => {
    assert.equal(pickAddress(LAPTOP), '192.168.1.103');
  });

  it('takes another private address of this machine when asked', () => {
    assert.equal(pickAddress({ ...LAPTOP, tailscale0: [at('100.101.102.103')] }, '100.101.102.103'), '100.101.102.103');
  });

  it('refuses to listen on every interface', () => {
    assert.throws(() => pickAddress(LAPTOP, '0.0.0.0'), /0\.0\.0\.0 is not a private address/);
  });

  it("refuses an address that isn't this machine's", () => {
    assert.throws(() => pickAddress(LAPTOP, '192.168.1.50'), /not a private address of this machine/);
  });

  it('never picks a public address', () => {
    const server = { eth0: [at('203.0.113.7')] };
    assert.throws(() => pickAddress(server), /Found 0/);
    assert.throws(() => pickAddress(server, '203.0.113.7'), /not a private address/);
  });

  it('lists the choices when there are several', () => {
    assert.throws(
      () => pickAddress({ ...LAPTOP, enp1s0: [at('192.168.1.104')] }),
      /Found 2[\s\S]*192\.168\.1\.103 \(wlp0s20f3\)[\s\S]*192\.168\.1\.104 \(enp1s0\)/,
    );
  });
});
