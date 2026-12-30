// A small family of blue tones keeps neighborhoods related visually.
export function topicTone(index) {
  const tones = ['#82b9ff', '#5796e8', '#b5dcff', '#659fe0', '#91c9ff'];
  return tones[index % tones.length];
}

// Keep the shape's brightness detail and give it a cool blue glow.
export function tintStarlight(colors) {
  for (let i = 0; i < colors.length; i += 3) {
    const light = colors[i] * 0.2126 + colors[i+1] * 0.7152 + colors[i+2] * 0.0722;
    colors[i] = light * (0.45 + 0.35 * light);
    colors[i+1] = light * (0.72 + 0.22 * light);
    colors[i+2] = light * 1.12;
  }
}
