import {
  CoopMessage,
  CoopRole,
  generateShortRoomCode,
  normalizeRoomCode,
  toPeerId,
} from './coopCore';

interface PeerDataConn {
  open: boolean;
  send: (data: unknown) => void;
  close: () => void;
  on: (event: string, cb: (arg?: unknown) => void) => void;
}

interface PeerInstance {
  id?: string;
  destroy: () => void;
  connect: (id: string, opts?: { reliable?: boolean }) => PeerDataConn;
  on: (event: string, cb: (arg?: unknown) => void) => void;
}

type PeerCtor = new (id?: string, opts?: Record<string, unknown>) => PeerInstance;

function getPeerCtor(): PeerCtor | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { Peer?: PeerCtor }).Peer;
  return typeof ctor === 'function' ? ctor : null;
}

async function waitForPeerCtor(timeoutMs = 5000): Promise<PeerCtor | null> {
  const existing = getPeerCtor();
  if (existing) return existing;
  const started = Date.now();
  return new Promise((resolve) => {
    const tick = () => {
      const found = getPeerCtor();
      if (found) {
        resolve(found);
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        resolve(null);
        return;
      }
      window.setTimeout(tick, 120);
    };
    tick();
  });
}

export type CoopNetStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'joining'
  | 'connected'
  | 'disconnected'
  | 'error';

export class CoopPeerSession {
  public role: CoopRole = 'solo';
  public roomCode = '';
  public status: CoopNetStatus = 'idle';

  private peer: PeerInstance | null = null;
  private conn: PeerDataConn | null = null;
  private onMessageCb: ((msg: CoopMessage) => void) | null = null;
  private onStatusCb: ((status: CoopNetStatus, detail?: string) => void) | null = null;

  public onMessage(cb: (msg: CoopMessage) => void): void {
    this.onMessageCb = cb;
  }

  public onStatus(cb: (status: CoopNetStatus, detail?: string) => void): void {
    this.onStatusCb = cb;
  }

  private setStatus(status: CoopNetStatus, detail?: string): void {
    this.status = status;
    this.onStatusCb?.(status, detail);
  }

  private wireConnection(conn: PeerDataConn): void {
    this.conn = conn;
    conn.on('open', () => {
      this.setStatus('connected');
    });
    conn.on('data', (data) => {
      if (data && typeof data === 'object' && 't' in data) {
        this.onMessageCb?.(data as CoopMessage);
      }
    });
    conn.on('close', () => {
      this.setStatus('disconnected', 'El otro jugador se desconectó.');
    });
    conn.on('error', () => {
      this.setStatus('error', 'Hubo un problema con la conexión P2P.');
    });
  }

  public async createRoom(attempt = 0): Promise<string | null> {
    this.destroy();
    this.role = 'host';
    this.setStatus('creating');

    const Peer = await waitForPeerCtor();
    if (!Peer) {
      this.setStatus('error', 'No se pudo cargar PeerJS desde CDN. Revisá tu conexión.');
      return null;
    }

    const code = generateShortRoomCode();
    this.roomCode = code;

    return new Promise((resolve) => {
      let settled = false;
      const peer = new Peer(toPeerId(code), { debug: 0 });
      this.peer = peer;

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        this.setStatus('waiting');
        resolve(code);
      });

      peer.on('connection', (rawConn) => {
        const incoming = rawConn as PeerDataConn;
        if (this.conn?.open) {
          incoming.close();
          return;
        }
        this.wireConnection(incoming);
      });

      peer.on('error', (err) => {
        const errType = (err as { type?: string } | undefined)?.type ?? '';
        if (errType === 'unavailable-id' && attempt < 3 && !settled) {
          settled = true;
          peer.destroy();
          this.createRoom(attempt + 1).then(resolve);
          return;
        }
        if (!settled) {
          settled = true;
          this.setStatus('error', 'No se pudo crear la sala. Intentá de nuevo.');
          resolve(null);
        }
      });
    });
  }

  public async joinRoom(rawCode: string): Promise<boolean> {
    const code = normalizeRoomCode(rawCode);
    if (code.length < 4) {
      this.setStatus('error', 'Ingresá el código de sala del Jugador 1.');
      return false;
    }

    this.destroy();
    this.role = 'guest';
    this.roomCode = code;
    this.setStatus('joining');

    const Peer = await waitForPeerCtor();
    if (!Peer) {
      this.setStatus('error', 'No se pudo cargar PeerJS desde CDN. Revisá tu conexión.');
      return false;
    }

    return new Promise((resolve) => {
      let settled = false;
      const peer = new Peer(undefined, { debug: 0 });
      this.peer = peer;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.setStatus('error', 'No se encontró la sala. Revisá el código.');
          resolve(false);
        }
      }, 10000);

      peer.on('open', () => {
        const conn = peer.connect(toPeerId(code), { reliable: true });
        this.wireConnection(conn);
        conn.on('open', () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            resolve(true);
          }
        });
      });

      peer.on('error', () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          this.setStatus('error', 'No se pudo conectar a esa sala.');
          resolve(false);
        }
      });
    });
  }

  public send(msg: CoopMessage): void {
    if (this.conn?.open) {
      try {
        this.conn.send(msg);
      } catch {
        // Drop packet cleanly on transient congestion
      }
    }
  }

  public destroy(): void {
    try {
      this.conn?.close();
    } catch {
      // Ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // Ignore
    }
    this.conn = null;
    this.peer = null;
    this.status = 'idle';
  }
}
