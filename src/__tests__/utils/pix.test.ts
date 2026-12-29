import { PixPayload } from '@/utils/pix';

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
    }
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

describe('utils/pix', () => {
  it('generates a valid EMVCo Pix payload with amount, normalized strings, and CRC16', () => {
    const pix = new PixPayload({
      key: 'pix@recanto.org.br',
      name: 'Associação Recanto Misericordioso Extra',
      city: 'São José dos Campos',
      amount: '25,5',
      txid: 'DOACAO01',
    });

    const payload = pix.getPayload();
    expect(payload.startsWith('000201')).toBe(true);
    expect(payload).toContain('BR.GOV.BCB.PIX');
    expect(payload).toContain('0118pix@recanto.org.br');
    expect(payload).toContain('540525.50');
    // Name normalized without accents and truncated to 25 chars
    expect(payload).toContain('5925Associacao Recanto Miseri');
    // City normalized without accents and truncated to 15 chars
    expect(payload).toContain('6015Sao Jose dos Ca');
    expect(payload).toContain('62120508DOACAO01');

    const bodyWithoutCrc = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(bodyWithoutCrc.endsWith('6304')).toBe(true);
    expect(crc).toBe(crc16Ccitt(bodyWithoutCrc));
  });

  it('omits field 54 when amount is absent and defaults empty txid to "***"', () => {
    const pix = new PixPayload({
      key: '12345678900',
      name: 'Recanto',
      city: 'Sumare',
      txid: '',
    });

    const payload = pix.getPayload();
    expect(payload).not.toContain('540');
    expect(payload).toContain('62070503***');
    expect(payload.slice(-4)).toBe(crc16Ccitt(payload.slice(0, -4)));
  });
});
