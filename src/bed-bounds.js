// World-space bounds of the beds built in private-rooms.js.
export function bedAt(room) {
  return {x:room.side*9.55, z:(room.z0+room.z1)/2-.85};
}

export function hitsBed({x:bx,z:bz}, x,y,z, margin) {
  const dz=Math.abs(z-bz);
  return (y<.84+margin && Math.abs(x-bx)<1.725+margin && dz<1.275+margin)
    || (y<1.595+margin && Math.abs(x-Math.sign(bx)*11.18)<.09+margin && dz<1.325+margin);
}

// Keep the companion on the leader's side of the bed, including when swapping leads.
export function avoidBed(bed, lead, pos) {
  if (!hitsBed(bed,pos.x,0,pos.z,.26)) return;
  if (Math.abs(lead.x-bed.x)>=2.025) pos.x=bed.x+Math.sign(lead.x-bed.x)*2.025;
  else pos.z=bed.z+Math.sign(lead.z-bed.z)*1.59;
}
