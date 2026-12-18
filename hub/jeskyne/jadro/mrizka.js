// Mřížka: čtverce 5 ft, nebo šestiúhelníky plochou stranou nahoru (sousední středy 5 ft od sebe).
// Souřadnice jsou v políčkách.

const S3 = Math.sqrt(3);
export const HEX_A = 0.5; // vnitřní poloměr: dva sousední středy jsou 1 políčko od sebe
export const HEX_R = HEX_A * 2 / S3; // vnější poloměr (střed → vrchol)

export function stredHexu(x, y) {
  const q = (2 / 3) * x / HEX_R;
  const r = (-x / 3 + (S3 / 3) * y) / HEX_R;
  let rx = Math.round(q);
  let rz = Math.round(r);
  const ry = Math.round(-q - r);
  const dx = Math.abs(rx - q);
  const dy = Math.abs(ry + q + r);
  const dz = Math.abs(rz - r);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dz > dy) rz = -rx - ry;
  rx += 0; rz += 0; // bez −0
  return { q: rx, r: rz, x: HEX_R * 1.5 * rx, y: HEX_R * S3 * (rz + rx / 2) };
}

/** Vzdálenost bodu k nejbližší čáře mřížky, v políčkách. */
export function vzdalenostKMrizce(typ, x, y) {
  if (typ === 'hex') {
    const s = stredHexu(x, y);
    const px = Math.abs(x - s.x);
    const py = Math.abs(y - s.y);
    return HEX_A - Math.max(py, px * (S3 / 2) + py / 2);
  }
  const dx = Math.abs(x - Math.round(x));
  const dy = Math.abs(y - Math.round(y));
  return dx < dy ? dx : dy;
}
