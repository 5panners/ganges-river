// Online play: the artifact's live room when hosted on claude.ai, BroadcastChannel (other tabs) when run elsewhere.
export async function connect(ready) {
  let room = null; try { room = window.claude?.use ? await window.claude.use('room') : null; } catch { }
  if (room) {
    let grp = null, joined = false, cb = () => { }, off = null; const enter = async () => { try { grp = await room.join('ghat'); } catch { grp = room; } if (!joined) return leave(); off = grp.onPeers(({ peers }) => cb(peers.filter(p => !p.sameTab && p.kind === 'viewer').map(p => ({ id: p.peer, data: p.presence?.g }))), () => cb([])); };
    const leave = () => { off?.(); off = null; if (grp && grp !== room) grp.leave().catch(() => { }); else grp?.presence({ g: null }).catch(() => { }); grp = null; };
    ready({ id: () => room.peers().find(p => p.sameTab)?.peer, onPeers: f => cb = f, join() { if (!joined) { joined = true; enter(); } }, leave() { if (joined) { joined = false; leave(); cb([]); } }, send(d) { grp?.presence({ g: d }).catch(() => { }); } }); return;
  }
  if (window.claude?.use || !('BroadcastChannel' in window)) return;
  const bc = new BroadcastChannel('ganga-paar'), id = Math.random().toString(36).slice(2), all = new Map(); let cb = () => { }, joined = false; const fire = () => cb([...all].map(([k, v]) => ({ id: k, data: v.d })));
  bc.onmessage = e => { const { id: k, d } = e.data; if (!joined) return; d ? all.set(k, { d, t: Date.now() }) : all.delete(k); fire(); }; setInterval(() => { let c = 0; for (const [k, v] of all) if (Date.now() - v.t > 5000) { all.delete(k); c = 1; } if (c) fire(); }, 1000);
  addEventListener('pagehide', () => bc.postMessage({ id }));
  ready({ id: () => id, onPeers: f => cb = f, join() { joined = true; }, leave() { if (joined) { joined = false; all.clear(); bc.postMessage({ id }); fire(); } }, send(d) { bc.postMessage({ id, d }); } });
}
