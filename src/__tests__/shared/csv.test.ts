import { downloadCsv, toCsv } from '@/shared/utils/csv';

describe('shared/utils/csv', () => {
  it('serializes rows to RFC 4180 CSV with automatic or explicit headers', () => {
    expect(toCsv([])).toBe('');

    const rows = [
      { name: 'Maria, "Mãe"', bio: 'Linha 1\nLinha 2', empty: null, missing: undefined, score: 10 },
    ];
    expect(toCsv(rows)).toBe(
      'name,bio,empty,missing,score\r\n"Maria, ""Mãe""","Linha 1\nLinha 2",,,10',
    );
    expect(toCsv(rows, ['score', 'name'])).toBe('score,name\r\n10,"Maria, ""Mãe"""');
  });

  it('creates an anchor, triggers download, and revokes the blob URL', () => {
    let createdBlob: Blob | null = null;
    const revokedUrls: string[] = [];

    downloadCsv('alunos.csv', 'id,nome\r\n1,Ana', {
      createObjectURL: (blob) => {
        createdBlob = blob;
        return 'blob:csv-1';
      },
      revokeObjectURL: (url) => {
        revokedUrls.push(url);
      },
    });

    expect(createdBlob).not.toBeNull();
    expect(revokedUrls).toEqual(['blob:csv-1']);
    expect(document.querySelector('a')).toBeNull();
  });
});
