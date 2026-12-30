/** Рисует картинку на холсте в нужном размере. Заодно пропадают EXIF, в том числе место съёмки. */
async function redraw(file: Blob, width: number, height: number, square: boolean) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const source = square
    ? { x: (bitmap.width - side) / 2, y: (bitmap.height - side) / 2, w: side, h: side }
    : { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
  const scale = Math.min(1, width / source.w, height / source.h);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.w * scale);
  canvas.height = Math.round(source.h * scale);
  canvas
    .getContext('2d')!
    .drawImage(bitmap, source.x, source.y, source.w, source.h, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** JPEG для отправки: крупнее 1600 точек по стороне на телефоне разницы не видно. */
export async function shrinkPhoto(file: Blob, max = 1600): Promise<Blob> {
  const canvas = await redraw(file, max, max, false);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not read the photo'))),
      'image/jpeg',
      0.82,
    );
  });
}

/** Квадрат из середины, строкой для профиля. */
export async function avatarImage(file: Blob): Promise<string> {
  return (await redraw(file, 256, 256, true)).toDataURL('image/jpeg', 0.85);
}
