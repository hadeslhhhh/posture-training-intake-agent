// Short-term spatial continuity, not biometric identification.
const torso = [11, 12, 23, 24];
function candidate(pose, mask, index) {
  if (!mask) return null;
  const pixels = mask.getAsFloat32Array();
  const { width, height } = mask;
  const points = torso.map(i => pose[i]);
  const supported = points.filter(p => {
    if (!p || p.visibility < .5 || !(p.x >= 0 && p.x < 1 && p.y >= 0 && p.y < 1)) return false;
    return pixels[Math.floor(p.y * height) * width + Math.floor(p.x * width)] >= .35;
  });
  if (supported.length < 3) return null;
  const center = axis => points.reduce((s,p) => s + p[axis], 0) / 4;
  const x = center("x"), y = center("y");
  const size = Math.max(...points.map(p => Math.hypot(p.x-x,p.y-y))) * 2;
  if (!(size > .055)) return null;
  return { x,y,size,index,pixels,width,height };
}

export function createTracker() {
  let anchor, count = 0, lastSeen = 0;
  return (poses, masks, now) => {
    const locked = count >= 3;
    if (locked && now - lastSeen > 1600) return { status: "lost" };
    const candidates = poses.map((p,i) => candidate(p,masks?.[i],i)).filter(Boolean);
    const nearby = candidates.filter(c => anchor &&
      Math.hypot(c.x-anchor.x,c.y-anchor.y) < Math.max(.05,anchor.size*.48) &&
      Math.abs(Math.log(c.size/anchor.size)) < .45);
    if (locked && nearby.length !== 1) return { status: "paused" };
    if (!locked && (poses.length !== 1 || !candidates.length)) {
      count = 0;
      anchor = null;
      return { status: poses.length > 1 ? "multiple" : "searching" };
    }
    const target = locked ? nearby[0] : candidates[0];
    count = nearby.length && now-lastSeen < 800 ? count+1 : locked ? 3 : 1;
    const { x,y,size } = target;
    anchor = { x,y,size };
    lastSeen = now;
    return count >= 3 ? { status: "locked", target } : { status: "searching" };
  };
}

// Darken only the background. Mask memory belongs to MediaPipe's synchronous callback.
export function shade(canvas, target) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!target) return ctx.clearRect(0,0,canvas.width,canvas.height);
  const {width,height,pixels} = target;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const image = ctx.createImageData(width,height);
  for (let i=0; i<pixels.length; i++) image.data[4*i+3] = 165*(1-pixels[i]);
  ctx.putImageData(image,0,0);
}
