// Shared canvas helpers for the scoreboard and menus: text and rounded panels.
export function text(ctx, value, x, y, size, colour, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

export function panel(ctx, x, y, w, h, colour, radius = 12) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}
