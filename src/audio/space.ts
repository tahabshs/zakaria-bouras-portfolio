import { STEP } from './harmony';

/** The echo and the hall around the music. Both are in time with it, so that repeats fall between the notes. */
export class Space {
  readonly echo: GainNode;
  readonly hall: GainNode;

  constructor(context: BaseAudioContext, out: AudioNode) {
    this.hall = new GainNode(context);
    this.hall.connect(new ConvolverNode(context, { buffer: hallOf(context) })).connect(out);

    // Three sixteenths to the left, then three to the right, each round softer and duller.
    this.echo = new GainNode(context);
    const time = STEP * 3;
    const left = new DelayNode(context, { delayTime: time, maxDelayTime: 1 });
    const right = new DelayNode(context, { delayTime: time, maxDelayTime: 1 });
    const again = new GainNode(context, { gain: 0.44 });
    this.echo
      .connect(new BiquadFilterNode(context, { type: 'highpass', frequency: 240 }))
      .connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 2600 }))
      .connect(left);
    left.connect(new GainNode(context, { gain: 0.75 })).connect(right).connect(again).connect(left);
    for (const [side, pan] of [[left, -0.7], [right, 0.7]] as const) {
      const place = new StereoPannerNode(context, { pan });
      side.connect(place).connect(out);
      place.connect(new GainNode(context, { gain: 0.3 })).connect(this.hall);
    }
  }
}

/** A hall, as the sound of one clap in it: it begins softly, and high tones die away first. */
function hallOf(context: BaseAudioContext): AudioBuffer {
  // Longer halls cost a phone too much. The echo, which also goes through the hall, makes up for it.
  const seconds = 3.2;
  const rate = context.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = context.createBuffer(2, length, rate);
  const before = Math.floor(rate * 0.028);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let soft = 0;
    for (let i = before; i < length; i++) {
      const t = (i - before) / rate;
      soft += (Math.random() * 2 - 1 - soft) * (0.06 + 0.5 * Math.exp(-t * 1.5));
      data[i] = soft * Math.exp(-t * 1.25) * Math.min(1, t * 24) * Math.min(1, (length - i) / (rate * 1.2));
    }
  }
  return buffer;
}
