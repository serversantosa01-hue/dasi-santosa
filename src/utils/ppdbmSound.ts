export function playBankingQueueChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 783.99]; // D5 -> G5 soft banking chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.22 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.45);
    });
  } catch {
    // Audio playback blocked by browser autoplay policy — ignore safely
  }
}

export function announceQueueVoice(noAntrian: string, meja: number, namaPemohon?: string): void {
  if (typeof window === 'undefined') return;
  playBankingQueueChime();
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const spokenNo = noAntrian.replace(/-/g, ' ').split('').join(' ');
    const text = namaPemohon
      ? `Nomor antrian ${spokenNo}, atas nama ${namaPemohon}, silakan menuju ke meja ${meja}.`
      : `Nomor antrian ${spokenNo}, silakan menuju ke meja ${meja}.`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 0.92;
    utter.pitch = 1;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors cleanly
  }
}
