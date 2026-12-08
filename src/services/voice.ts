// Chat vocal entre les 2 joueurs d'une salle en ligne (WebRTC, version navigateur).
// - La mise en relation passe par le canal temps réel PRIVÉ de la salle (seuls les 2 joueurs y ont accès).
// - La voix va directement d'un appareil à l'autre, chiffrée (DTLS-SRTP) : elle ne passe pas par Supabase
//   et n'est jamais enregistrée.
// - Le micro n'est ouvert que si le joueur appuie sur le bouton, et le navigateur demande l'autorisation.
import { Platform } from 'react-native';

export type VoiceStatus = 'off' | 'connecting' | 'connected' | 'error';
export type VoiceState = {
  micOn: boolean;
  remoteActive: boolean; // l'adversaire a son micro ouvert
  remoteMuted: boolean;  // tu as coupé le son de l'adversaire
  status: VoiceStatus;
  error: string | null;
};

type Signal =
  | { kind: 'description'; sdp: { type: string; sdp: string } }
  | { kind: 'candidate'; candidate: Record<string, unknown> }
  | { kind: 'bye' };

const G: any = globalThis as any;

// Serveurs STUN publics (trouver le chemin réseau). Un serveur TURN (relais) peut être ajouté
// avec EXPO_PUBLIC_TURN_URL / _USERNAME / _CREDENTIAL pour les réseaux très fermés.
function iceServers() {
  const list: any[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const url = process.env.EXPO_PUBLIC_TURN_URL;
  if (url) {
    list.push({
      urls: url,
      username: process.env.EXPO_PUBLIC_TURN_USERNAME,
      credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL,
    });
  }
  return list;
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

export class VoiceChat {
  state: VoiceState = { micOn: false, remoteActive: false, remoteMuted: false, status: 'off', error: null };
  private pc: any = null;
  private stream: any = null;
  private audio: any = null;
  private makingOffer = false;
  private ignoreOffer = false;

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

  private ensurePc() {
    if (this.pc) return this.pc;
    const pc = new G.RTCPeerConnection({ iceServers: iceServers() });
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
      if (!this.audio) {
        this.audio = new G.Audio();
        this.audio.autoplay = true;
      }
      this.audio.srcObject = e.streams?.[0] ?? new G.MediaStream([e.track]);
      this.audio.muted = this.state.remoteMuted;
      Promise.resolve(this.audio.play?.()).catch(() => {});
      this.set({ remoteActive: true });
      e.track.onended = () => this.set({ remoteActive: false });
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') this.set({ status: 'connected', error: null });
      else if (s === 'failed') {
        pc.restartIce?.();
        this.set({ status: 'error', error: 'Connexion vocale impossible sur ce réseau.' });
      } else if (s === 'connecting' || s === 'new') {
        if (this.state.micOn || this.state.remoteActive) this.set({ status: 'connecting' });
      }
    };
    this.pc = pc;
    return pc;
  }

  /** Message reçu de l'adversaire via le canal de la salle. */
  async handle(raw: unknown) {
    const msg = parse(raw);
    if (!msg) return;
    if (msg.kind === 'bye') {
      this.set({ remoteActive: false });
      if (!this.state.micOn) this.closePc();
      return;
    }
    const pc = this.ensurePc();
    try {
      if (msg.kind === 'description') {
        const collision = msg.sdp.type === 'offer' && (this.makingOffer || pc.signalingState !== 'stable');
        this.ignoreOffer = !this.polite && collision;
        if (this.ignoreOffer) return;
        await pc.setRemoteDescription(msg.sdp);
        if (msg.sdp.type === 'offer') {
          await pc.setLocalDescription();
          this.send({ kind: 'description', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
        }
      } else if (msg.kind === 'candidate') {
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
    try {
      this.set({ status: 'connecting', error: null });
      this.stream = await G.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      const pc = this.ensurePc();
      for (const track of this.stream.getAudioTracks()) pc.addTrack(track, this.stream);
      this.set({ micOn: true, status: pc.connectionState === 'connected' ? 'connected' : 'connecting' });
    } catch (e: any) {
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      this.set({
        micOn: false,
        status: 'error',
        error: denied ? 'Micro refusé. Autorise-le dans le navigateur (icône à gauche de l’adresse).' : 'Aucun micro disponible.',
      });
    }
  }

  /** Ferme le micro (le voyant du navigateur s'éteint). */
  disableMic() {
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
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
    const remoteMuted = !this.state.remoteMuted;
    if (this.audio) this.audio.muted = remoteMuted;
    this.set({ remoteMuted });
  }

  private closePc() {
    if (this.pc) {
      try { this.pc.close(); } catch { /* déjà fermé */ }
      this.pc = null;
    }
    if (this.audio) {
      this.audio.srcObject = null;
      this.audio = null;
    }
    this.makingOffer = false;
    this.ignoreOffer = false;
    if (!this.state.micOn) this.set({ status: 'off' });
  }

  destroy() {
    if (this.state.micOn) this.disableMic();
    this.closePc();
  }
}
