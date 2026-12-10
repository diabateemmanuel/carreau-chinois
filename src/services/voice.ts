// Chat vocal entre les 2 joueurs d'une salle en ligne (WebRTC, version navigateur).
// - La mise en relation passe par la table voice_signals (seuls les 2 joueurs y ont accès).
// - La voix va directement d'un appareil à l'autre, chiffrée (DTLS-SRTP) : elle ne passe pas par Supabase
//   et n'est jamais enregistrée. Si les réseaux bloquent la connexion directe, un relais TURN est utilisé
//   (Open Relay / Metered, à configurer dans .env).
// - Le micro n'est ouvert que si le joueur appuie sur le bouton, et le navigateur demande l'autorisation.
import { Platform } from 'react-native';

export type VoiceStatus = 'off' | 'connecting' | 'connected' | 'error';
export type VoiceState = {
  micOn: boolean;
  remoteActive: boolean; // l'adversaire a son micro ouvert
  remoteMuted: boolean;  // tu as coupé le son de l'adversaire
  needsUnlock: boolean;  // le navigateur attend un appui pour jouer le son (iPhone)
  status: VoiceStatus;
  error: string | null;
};
export type VoiceLevels = { me: number; them: number }; // 0 à 1

type Signal =
  | { kind: 'description'; sdp: { type: string; sdp: string } }
  | { kind: 'candidate'; candidate: Record<string, unknown> }
  | { kind: 'bye' };

const G: any = globalThis as any;

// ---------- Serveurs réseau ----------
const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] };
let iceCache: { at: number; list: any[] } | null = null;

// Adresse Open Relay (Metered) qui fournit des identifiants de relais temporaires.
// Elle est publique par nature (le navigateur doit la lire) : elle ne donne accès qu'au relais.
// Peut être remplacée par EXPO_PUBLIC_METERED_TURN_URL dans le fichier .env.
const METERED_TURN_URL = '';

function meteredUrl(): string {
  const u = process.env.EXPO_PUBLIC_METERED_TURN_URL || METERED_TURN_URL;
  return /^https:\/\/[a-z0-9-]+\.metered\.live\/api\/v1\/turn\/credentials\?apiKey=[A-Za-z0-9_-]+$/.test(u) ? u : '';
}

/** STUN public + relais TURN s'il est configuré (indispensable entre certains réseaux, ex. Wi-Fi ↔ 4G). */
async function iceServers(): Promise<any[]> {
  if (iceCache && Date.now() - iceCache.at < 10 * 60_000) return iceCache.list;
  const list: any[] = [STUN];
  // 1. Open Relay / Metered : adresse qui renvoie des identifiants temporaires.
  const metered = meteredUrl();
  let relayOk = false;
  if (metered) {
    try {
      const r = await fetch(metered);
      const servers = await r.json();
      // On ne garde que des entrées de serveur bien formées.
      const valid = Array.isArray(servers)
        ? servers.filter((s: any) => s && (typeof s.urls === 'string' || Array.isArray(s.urls)))
        : [];
      list.push(...valid);
      relayOk = valid.some((s: any) => String(s.urls).includes('turn'));
    } catch {
      // relais indisponible : on tente quand même sans
    }
  }
  // 2. Relais fixe (autre fournisseur).
  const url = process.env.EXPO_PUBLIC_TURN_URL;
  if (url) {
    list.push({
      urls: url.split(',').map((u) => u.trim()),
      username: process.env.EXPO_PUBLIC_TURN_USERNAME,
      credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL,
    });
  }
  // Un échec du relais n'est pas gardé en mémoire : on réessaiera au prochain appel.
  if (relayOk || !metered) iceCache = { at: Date.now(), list };
  return list;
}

export function relayConfigured(): boolean {
  return !!(meteredUrl() || process.env.EXPO_PUBLIC_TURN_URL);
}

/** Le chat vocal marche dans le navigateur (ordinateur et téléphone). */
export function voiceSupported(): boolean {
  return Platform.OS === 'web' && !!G.RTCPeerConnection && !!G.navigator?.mediaDevices?.getUserMedia;
}

/** Vérifie qu'un message reçu a bien la forme attendue (rien d'autre n'est traité). */
function parse(m: unknown): Signal | null {
  const x = m as any;
  if (!x || typeof x !== 'object') return null;
  if (x.kind === 'bye') return { kind: 'bye' };
  if (x.kind === 'description' && x.sdp && (x.sdp.type === 'offer' || x.sdp.type === 'answer')
      && typeof x.sdp.sdp === 'string' && x.sdp.sdp.length < 20000) {
    return { kind: 'description', sdp: { type: x.sdp.type, sdp: x.sdp.sdp } };
  }
  if (x.kind === 'candidate' && x.candidate && typeof x.candidate === 'object'
      && typeof x.candidate.candidate === 'string' && x.candidate.candidate.length < 2000) {
    return { kind: 'candidate', candidate: x.candidate };
  }
  return null;
}

/** Mesure le volume d'un flux audio (pour le vumètre et l'indicateur « parle »). */
function meter(ctx: any, stream: any) {
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  const buf = new Uint8Array(an.fftSize);
  return {
    level() {
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      return Math.min(1, Math.sqrt(sum / buf.length) * 4);
    },
    stop() { try { src.disconnect(); } catch { /* déjà coupé */ } },
  };
}

export class VoiceChat {
  state: VoiceState = {
    micOn: false, remoteActive: false, remoteMuted: false, needsUnlock: false, status: 'off', error: null,
  };
  private pc: any = null;
  private pcPromise: Promise<any> | null = null;
  private stream: any = null;
  private audio: any = null;
  private ctx: any = null;
  private meMeter: ReturnType<typeof meter> | null = null;
  private themMeter: ReturnType<typeof meter> | null = null;
  private levelTimer: any = null;
  private levelListeners = new Set<(l: VoiceLevels) => void>();
  private makingOffer = false;
  private ignoreOffer = false;
  private pendingCandidates: any[] = [];

  /** polite = ce joueur cède en cas d'appels simultanés (négociation « parfaite » WebRTC). */
  constructor(
    private send: (msg: unknown) => void,
    private polite: boolean,
    private onChange: (s: VoiceState) => void,
  ) {}

  private set(patch: Partial<VoiceState>) {
    this.state = { ...this.state, ...patch };
    this.onChange(this.state);
  }

  // ---------- Son : déblocage (iPhone/Safari exigent un appui) ----------
  private ensureAudio() {
    if (!this.audio) {
      this.audio = new G.Audio();
      this.audio.autoplay = true;
      this.audio.setAttribute?.('playsinline', '');
    }
    return this.audio;
  }

  /** À appeler pendant un appui (bouton) : autorise le navigateur à jouer la voix de l'adversaire. */
  unlock() {
    const a = this.ensureAudio();
    if (!a.srcObject && G.MediaStream) a.srcObject = new G.MediaStream();
    Promise.resolve(a.play?.()).then(() => this.set({ needsUnlock: false })).catch(() => {});
    if (!this.ctx && (G.AudioContext || G.webkitAudioContext)) {
      this.ctx = new (G.AudioContext || G.webkitAudioContext)();
    }
    Promise.resolve(this.ctx?.resume?.()).catch(() => {});
  }

  // ---------- Vumètre ----------
  subscribeLevels(fn: (l: VoiceLevels) => void) {
    this.levelListeners.add(fn);
    this.startLevels();
    return () => { this.levelListeners.delete(fn); };
  }

  private startLevels() {
    if (this.levelTimer) return;
    this.levelTimer = setInterval(() => {
      const l = { me: this.meMeter?.level() ?? 0, them: this.themMeter?.level() ?? 0 };
      this.levelListeners.forEach((f) => f(l));
    }, 110);
  }

  // ---------- Connexion ----------
  private async ensurePc() {
    if (this.pc) return this.pc;
    if (this.pcPromise) return this.pcPromise;
    this.pcPromise = (async () => {
      const pc = new G.RTCPeerConnection({ iceServers: await iceServers() });
      pc.onicecandidate = (e: any) => {
        if (e.candidate) this.send({ kind: 'candidate', candidate: e.candidate.toJSON() });
      };
      pc.onnegotiationneeded = async () => {
        try {
          this.makingOffer = true;
          await pc.setLocalDescription();
          this.send({ kind: 'description', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
        } catch {
          // nouvelle tentative au prochain changement
        } finally {
          this.makingOffer = false;
        }
      };
      pc.ontrack = (e: any) => {
        const a = this.ensureAudio();
        const stream = e.streams?.[0] ?? new G.MediaStream([e.track]);
        a.srcObject = stream;
        a.muted = this.state.remoteMuted;
        Promise.resolve(a.play?.()).then(
          () => this.set({ needsUnlock: false }),
          () => this.set({ needsUnlock: true }), // iPhone : il faudra toucher « Activer le son »
        );
        try {
          if (this.ctx) { this.themMeter?.stop(); this.themMeter = meter(this.ctx, stream); }
        } catch { /* vumètre facultatif */ }
        this.set({ remoteActive: true });
        e.track.onended = () => this.set({ remoteActive: false });
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') {
          pc.restartIce?.();
          this.set({
            status: 'error',
            error: relayConfigured()
              ? 'Connexion vocale impossible pour le moment. Réessaie dans un instant.'
              : 'Vos réseaux ne permettent pas de vous relier directement (pays ou opérateurs différents). Le relais vocal n’est pas encore activé.',
          });
        }
      };
      pc.onconnectionstatechange = () => {
        const s = pc.connectionState;
        if (s === 'connected') this.set({ status: 'connected', error: null });
        else if ((s === 'connecting' || s === 'new') && (this.state.micOn || this.state.remoteActive)) {
          this.set({ status: 'connecting' });
        }
      };
      this.pc = pc;
      return pc;
    })();
    try {
      return await this.pcPromise;
    } finally {
      this.pcPromise = null;
    }
  }

  /** Message reçu de l'adversaire. */
  async handle(raw: unknown) {
    const msg = parse(raw);
    if (!msg) return;
    if (msg.kind === 'bye') {
      this.set({ remoteActive: false });
      this.themMeter?.stop();
      this.themMeter = null;
      if (!this.state.micOn) this.closePc();
      return;
    }
    const pc = await this.ensurePc();
    try {
      if (msg.kind === 'description') {
        const collision = msg.sdp.type === 'offer' && (this.makingOffer || pc.signalingState !== 'stable');
        this.ignoreOffer = !this.polite && collision;
        if (this.ignoreOffer) return;
        await pc.setRemoteDescription(msg.sdp);
        // Candidats arrivés avant la description : on les applique maintenant.
        for (const c of this.pendingCandidates.splice(0)) { try { await pc.addIceCandidate(c); } catch { /* périmé */ } }
        if (msg.sdp.type === 'offer') {
          await pc.setLocalDescription();
          this.send({ kind: 'description', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
        }
      } else if (msg.kind === 'candidate') {
        if (!pc.remoteDescription) { this.pendingCandidates.push(msg.candidate); return; }
        try {
          await pc.addIceCandidate(msg.candidate);
        } catch (e) {
          if (!this.ignoreOffer) throw e;
        }
      }
    } catch {
      // message hors séquence : ignoré, la négociation suivante corrigera
    }
  }

  /** Ouvre le micro (le navigateur demande l'autorisation la première fois). */
  async enableMic() {
    if (this.state.micOn) return;
    this.unlock(); // on profite de l'appui pour débloquer le son
    try {
      this.set({ status: 'connecting', error: null });
      if (G.isSecureContext === false) {
        throw Object.assign(new Error('https'), { name: 'SecurityError' });
      }
      this.stream = await G.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      try { if (this.ctx) this.meMeter = meter(this.ctx, this.stream); } catch { /* facultatif */ }
      const pc = await this.ensurePc();
      for (const track of this.stream.getAudioTracks()) pc.addTrack(track, this.stream);
      this.set({ micOn: true, status: pc.connectionState === 'connected' ? 'connected' : 'connecting' });
    } catch (e: any) {
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      this.set({
        micOn: false,
        status: 'error',
        error: denied
          ? 'Micro refusé. Autorise-le dans le navigateur (cadenas à gauche de l’adresse), puis réessaie.'
          : e?.name === 'NotFoundError' ? 'Aucun micro trouvé sur cet appareil.' : 'Micro indisponible (déjà utilisé par une autre appli ?).',
      });
    }
  }

  /** Ferme le micro (le voyant du navigateur s'éteint). */
  disableMic() {
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    this.meMeter?.stop();
    this.meMeter = null;
    if (this.pc) {
      for (const sender of this.pc.getSenders()) {
        if (sender.track === null || sender.track?.kind === 'audio') {
          try { this.pc.removeTrack(sender); } catch { /* déjà retiré */ }
        }
      }
    }
    this.send({ kind: 'bye' });
    this.set({ micOn: false, status: this.state.remoteActive ? this.state.status : 'off', error: null });
    if (!this.state.remoteActive) this.closePc();
  }

  toggleMic() {
    return this.state.micOn ? this.disableMic() : this.enableMic();
  }

  /** Coupe / remet le son de l'adversaire chez toi. */
  toggleRemote() {
    this.unlock();
    const remoteMuted = !this.state.remoteMuted;
    if (this.audio) this.audio.muted = remoteMuted;
    this.set({ remoteMuted });
  }

  private closePc() {
    if (this.pc) {
      try { this.pc.close(); } catch { /* déjà fermé */ }
      this.pc = null;
    }
    if (this.audio) this.audio.srcObject = null;
    this.themMeter?.stop();
    this.themMeter = null;
    this.pendingCandidates = [];
    this.makingOffer = false;
    this.ignoreOffer = false;
    if (!this.state.micOn) this.set({ status: 'off' });
  }

  destroy() {
    if (this.state.micOn) this.disableMic();
    this.closePc();
    if (this.levelTimer) clearInterval(this.levelTimer);
    this.levelTimer = null;
    this.levelListeners.clear();
    try { this.ctx?.close?.(); } catch { /* déjà fermé */ }
    this.audio = null;
  }
}
