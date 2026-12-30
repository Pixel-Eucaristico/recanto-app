import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { uploadFileWithProgress } from '@/features/formation-admin/components/VideoPicker/VideoPicker';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker/VideoPicker';

interface UploadScenario {
  status: number;
  responseText: string;
  progress?: { lengthComputable: boolean; loaded: number; total: number };
  completeUpload?: boolean;
  networkError?: boolean;
}

interface UploadRequestRecord {
  method: string;
  url: string;
  async: boolean;
  headers: Map<string, string>;
  body?: unknown;
}

function startUpload(scenario: UploadScenario) {
  const original = globalThis.XMLHttpRequest;
  const progress: number[] = [];
  const record: UploadRequestRecord = {
    method: '',
    url: '',
    async: false,
    headers: new Map(),
  };

  class InMemoryXhr {
    readyState = 4;
    status = scenario.status;
    responseText = scenario.responseText;
    onloadend: ((event: ProgressEvent) => void) | null = null;
    onerror: ((event: ProgressEvent) => void) | null = null;
    upload: {
      onprogress: ((event: ProgressEvent) => void) | null;
      onload: ((event: ProgressEvent) => void) | null;
    } = { onprogress: null, onload: null };

    open(method: string, url: string, async: boolean) {
      record.method = method;
      record.url = url;
      record.async = async;
    }

    setRequestHeader(name: string, value: string) {
      record.headers.set(name, value);
    }

    send(body: unknown) {
      record.body = body;
      if (scenario.progress) {
        this.upload.onprogress?.(scenario.progress as ProgressEvent);
      }
      if (scenario.completeUpload) {
        this.upload.onload?.(new ProgressEvent('load'));
      }
      if (scenario.networkError) {
        this.onerror?.(new ProgressEvent('error'));
      } else {
        this.onloadend?.(new ProgressEvent('loadend'));
      }
    }
  }

  globalThis.XMLHttpRequest = InMemoryXhr as unknown as typeof XMLHttpRequest;
  const promise = uploadFileWithProgress(
    'https://upload.example/session',
    new File(['video-bytes'], 'aula.mp4', { type: 'video/mp4' }),
    (value) => progress.push(value),
  );
  globalThis.XMLHttpRequest = original;

  return { promise, progress, record };
}

describe('VideoPicker resumable upload transport', () => {
  it('sends a PUT with the file MIME type, reports progress and parses YouTube metadata', async () => {
    const { promise, progress, record } = startUpload({
      status: 201,
      responseText: JSON.stringify({
        id: 'yt-1',
        snippet: { title: 'Aula enviada' },
        contentDetails: { duration: 'PT1H2M3S' },
      }),
      progress: { lengthComputable: true, loaded: 5, total: 10 },
    });

    await expect(promise).resolves.toMatchObject({ id: 'yt-1' });
    expect(progress).toEqual([50]);
    expect(record).toMatchObject({
      method: 'PUT',
      url: 'https://upload.example/session',
      async: true,
    });
    expect(record.headers.get('Content-Type')).toBe('video/mp4');
    expect(record.body).toBeInstanceOf(File);
  });

  it('treats CORS response loss after completed bytes as a polling handoff', async () => {
    const { promise, progress } = startUpload({
      status: 0,
      responseText: '',
      progress: { lengthComputable: true, loaded: 10, total: 10 },
      networkError: true,
    });

    await expect(promise).resolves.toEqual({ id: '' });
    expect(progress).toEqual([100]);
  });

  it('uses upload completion to distinguish CORS response loss from an interrupted upload', async () => {
    const completed = startUpload({
      status: 0,
      responseText: '',
      completeUpload: true,
    });
    await expect(completed.promise).resolves.toEqual({ id: '' });

    const interrupted = startUpload({ status: 0, responseText: '' });
    await expect(interrupted.promise).rejects.toThrow('Falha de rede antes do upload completar.');
  });

  it('rejects network and HTTP failures that happen before a successful upload response', async () => {
    const networkFailure = startUpload({ status: 0, responseText: '', networkError: true });
    await expect(networkFailure.promise).rejects.toThrow('Erro de rede antes do upload completar.');

    const httpFailure = startUpload({ status: 502, responseText: 'gateway indisponível' });
    await expect(httpFailure.promise).rejects.toThrow('Upload falhou 502: gateway indisponível');
  });

  it('uses an empty upload id for empty or malformed success responses', async () => {
    const empty = startUpload({ status: 204, responseText: '' });
    await expect(empty.promise).resolves.toEqual({ id: '' });

    const malformed = startUpload({ status: 200, responseText: '{' });
    await expect(malformed.promise).resolves.toEqual({ id: '' });
  });

  it('recovers a CORS upload by polling and picks the matching newly uploaded video', async () => {
    const picks: Array<{ url: string; durationSeconds: number; title: string }> = [];
    let videoListCalls = 0;
    const view = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(video) => picks.push(video)}
        fetchFn={async (input) => {
          const url = String(input);
          if (url.includes('/status')) {
            return { ok: true, json: async () => ({ connected: true }) } as Response;
          }
          if (url.includes('/upload-session')) {
            return {
              ok: true,
              json: async () => ({ uploadUrl: 'https://upload.example/session' }),
            } as Response;
          }
          if (url.includes('/videos?max=50')) {
            return { ok: true, json: async () => ({ videos: [] }) } as Response;
          }
          if (url.includes('/videos?max=10')) {
            videoListCalls++;
            const videos =
              videoListCalls === 1
                ? []
                : [
                    {
                      id: 'older',
                      title: 'Vídeo antigo',
                      url: 'https://youtube.com/watch?v=older',
                      durationSeconds: 15,
                    },
                    {
                      id: 'uploaded',
                      title: 'Aula nova',
                      url: 'https://youtube.com/watch?v=uploaded',
                      durationSeconds: 125,
                    },
                  ];
            return { ok: true, json: async () => ({ videos }) } as Response;
          }
          return { ok: false, json: async () => ({ error: 'endpoint inesperado' }) } as Response;
        }}
        uploadFn={async (_url, _file, onProgress) => {
          onProgress(100);
          return { id: '' };
        }}
      />,
    );

    try {
      fireEvent.click(await screen.findByRole('tab', { name: /Enviar novo/i }));
      fireEvent.change(view.container.querySelector('input[type="file"]')!, {
        target: { files: [new File(['aula'], 'Aula nova.mp4', { type: 'video/mp4' })] },
      });
      jest.useFakeTimers();
      fireEvent.click(screen.getByRole('button', { name: /Enviar para YouTube/i }));

      await act(async () => {
        await jest.advanceTimersByTimeAsync(2_000);
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(2_000);
      });

      expect(videoListCalls).toBe(2);
      expect(screen.getByText('Upload concluído!')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Usar este vídeo na aula/i }));
      expect(picks).toEqual([
        { url: 'https://youtube.com/watch?v=uploaded', durationSeconds: 125, title: 'Aula nova' },
      ]);
    } finally {
      view.unmount();
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });
});
