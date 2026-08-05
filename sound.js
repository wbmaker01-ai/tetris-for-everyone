class SoundManager {
    constructor() {
        this.audioContext = null;
        this.isPlaying = false;
        this.isMuted = false;
        this.tempo = 140; // BPM
        this.noteDuration = 60 / this.tempo;
        this.oscillator = null;
        this.gainNode = null;
        this.sequenceIndex = 0;
        this.nextNoteTime = 0;
        this.timerID = null;

        // Korobeiniki Theme Notes (Note, Duration in beats)
        this.melody = [
            ['E5', 1], ['B4', 0.5], ['C5', 0.5], ['D5', 1], ['C5', 0.5], ['B4', 0.5],
            ['A4', 1], ['A4', 0.5], ['C5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 0.5],
            ['B4', 1.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
            ['C5', 1], ['A4', 1], ['A4', 1], [null, 1], // Rest
            ['D5', 1.5], ['F5', 0.5], ['A5', 1], ['G5', 0.5], ['F5', 0.5],
            ['E5', 1.5], ['C5', 0.5], ['E5', 1], ['D5', 0.5], ['C5', 0.5],
            ['B4', 1], ['B4', 0.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
            ['C5', 1], ['A4', 1], ['A4', 1], [null, 1]
        ];

        this.frequencies = {
            'B4': 493.88,
            'C5': 523.25,
            'D5': 587.33,
            'E5': 659.25,
            'F5': 698.46,
            'G5': 783.99,
            'A4': 440.00,
            'A5': 880.00
        };
    }

    init() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    playTheme() {
        if (this.isPlaying || this.isMuted) return;
        this.init();
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        this.isPlaying = true;
        this.sequenceIndex = 0;
        this.nextNoteTime = this.audioContext.currentTime;
        this.scheduler();
    }

    stopTheme() {
        this.isPlaying = false;
        if (this.timerID) {
            clearTimeout(this.timerID);
            this.timerID = null;
        }
        if (this.oscillator) {
            try {
                this.oscillator.stop();
                this.oscillator.disconnect();
            } catch (e) {}
            this.oscillator = null;
        }
    }

    toggleMute(isGameActive = false) {
        this.isMuted = !this.isMuted;
        if (this.isMuted) {
            this.stopTheme();
        } else {
            if (isGameActive) {
                this.playTheme();
            }
        }
        return this.isMuted;
    }

    scheduler() {
        if (!this.isPlaying) return;

        while (this.nextNoteTime < this.audioContext.currentTime + 0.1) {
            this.playNote(this.melody[this.sequenceIndex]);
            this.advanceNote();
        }
        this.timerID = setTimeout(() => this.scheduler(), 25);
    }

    playNote(noteInfo) {
        const noteName = noteInfo[0];
        const duration = noteInfo[1] * this.noteDuration;

        if (noteName && this.frequencies[noteName]) {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            osc.type = 'square'; // Retro sound
            osc.frequency.value = this.frequencies[noteName];

            osc.connect(gain);
            gain.connect(this.audioContext.destination);

            osc.start(this.nextNoteTime);
            osc.stop(this.nextNoteTime + duration - 0.05); // Slight staccato

            // Envelope to avoid clicking
            gain.gain.setValueAtTime(0.08, this.nextNoteTime);
            gain.gain.exponentialRampToValueAtTime(0.008, this.nextNoteTime + duration - 0.05);
        }
    }

    advanceNote() {
        const duration = this.melody[this.sequenceIndex][1] * this.noteDuration;
        this.nextNoteTime += duration;
        this.sequenceIndex++;
        if (this.sequenceIndex >= this.melody.length) {
            this.sequenceIndex = 0;
        }
    }

    // --- SFX (Effects) ---

    playSFX(type, param = null) {
        if (this.isMuted) return;
        this.init();
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        const now = this.audioContext.currentTime;

        if (type === 'move') {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(440, now + 0.04);

            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

            osc.connect(gain);
            gain.connect(this.audioContext.destination);

            osc.start(now);
            osc.stop(now + 0.04);
        } else if (type === 'rotate') {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(800, now + 0.06);

            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

            osc.connect(gain);
            gain.connect(this.audioContext.destination);

            osc.start(now);
            osc.stop(now + 0.06);
        } else if (type === 'drop') {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(40, now + 0.08);

            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            osc.connect(gain);
            gain.connect(this.audioContext.destination);

            osc.start(now);
            osc.stop(now + 0.08);
        } else if (type === 'clear') {
            const lineCount = param || 1;
            const notes = lineCount === 4 ? [523.25, 659.25, 783.99, 1046.50] :
                          lineCount === 3 ? [440, 554.37, 659.25] :
                          lineCount === 2 ? [392, 493.88] : [330];

            notes.forEach((freq, i) => {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                const startTime = now + i * 0.06;

                osc.type = 'square';
                osc.frequency.setValueAtTime(freq, startTime);

                gain.gain.setValueAtTime(0.15, startTime);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);

                osc.connect(gain);
                gain.connect(this.audioContext.destination);

                osc.start(startTime);
                osc.stop(startTime + 0.12);
            });
        } else if (type === 'gameover') {
            const notes = [440, 415.30, 392, 369.99];
            notes.forEach((freq, i) => {
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();
                const startTime = now + i * 0.12;

                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(freq, startTime);

                gain.gain.setValueAtTime(0.12, startTime);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

                osc.connect(gain);
                gain.connect(this.audioContext.destination);

                osc.start(startTime);
                osc.stop(startTime + 0.2);
            });
        }
    }
}

const soundManager = new SoundManager();
