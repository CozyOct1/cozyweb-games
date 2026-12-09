$.drawPixelGlyph = function (ctx, bitmap, x, y, scale) {
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 5; column++) {
      if (bitmap[row][column] === 1) {
        ctx.rect(x + column * scale, y + row * scale, scale, scale);
      }
    }
  }
};

$.text = function (opt) {
  const ctx = opt.ctx;
  const pixelSize = 5 * opt.scale;
  const lineHeight = Math.max(10, 6 * opt.scale);
  const font = `700 ${lineHeight}px "Radius CJK", "PingFang SC", "Microsoft YaHei", sans-serif`;
  const lines = Array.from(opt.text.split("\n"), (line) => Array.from(line));
  const needsCanvasFont = lines.some((line) => line.some((char) => !$.definitions.letters[char]));
  // The bundled Han glyphs are full-width; the original Latin glyphs use a 5×5 grid.
  const widths = lines.map((line) => {
    let width = Math.max(0, line.length - 1) * opt.hspacing;
    for (const char of line) {
      width += $.definitions.letters[char] ? pixelSize : lineHeight;
    }
    return width;
  });
  const width = Math.max(...widths);
  const height = lines.length * lineHeight + (lines.length - 1) * opt.vspacing;
  const sx = opt.halign === "center" ? opt.x - width / 2
    : opt.halign === "right" ? opt.x - width : opt.x;
  const sy = opt.valign === "center" ? opt.y - height / 2
    : opt.valign === "bottom" ? opt.y - height : opt.y;

  if (opt.render) {
    ctx.save();
    if (needsCanvasFont) {
      ctx.font = font;
      ctx.textBaseline = "middle";
    }
    ctx.beginPath();
    for (let i = 0; i < lines.length; i++) {
      let x = opt.halign === "center" ? opt.x - widths[i] / 2
        : opt.halign === "right" ? opt.x - widths[i] : opt.x;
      let y = sy + i * (lineHeight + opt.vspacing);
      if (opt.snap) {
        x = Math.floor(x);
        y = Math.floor(y);
      }

      for (const char of lines[i]) {
        const bitmap = $.definitions.letters[char];
        if (bitmap) {
          $.drawPixelGlyph(ctx, bitmap, x, y + (lineHeight - pixelSize) / 2, opt.scale);
          x += pixelSize;
        } else {
          ctx.fillText(char, x, y + lineHeight / 2);
          x += lineHeight;
        }
        x += opt.hspacing;
      }
    }
    ctx.fill();
    ctx.restore();
  }

  return { sx, sy, ex: sx + width, ey: sy + height, width, height };
};
