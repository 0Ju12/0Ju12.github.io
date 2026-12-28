// GitHub's git data calls for one private repository, in memory. Used by the prep-space move tests.
import { createHash } from 'node:crypto';
import { gitName, to64 } from '../docs/neo/prep-store.js';

export function github({ isPrivate = true, spoil = false } = {}) {
  const blobs = new Map(), trees = new Map(), commits = new Map(), refs = new Map(), log = [];
  const fail = status => Object.assign(new Error('GitHub ' + status), { status });
  const hash = x => createHash('sha1').update(JSON.stringify(x)).digest('hex');
  const save = async data => { const sha = await gitName(data); blobs.set(sha, data); return sha; };
  let before = null;
  const call = async (path, { method = 'GET', body, none } = {}) => {
    log.push(method + ' ' + path);
    const [route, query] = path.split('?ref='), miss = () => { if (none !== undefined) return none; throw fail(404); };
    if (route.startsWith('/git/ref/heads/')) { const sha = refs.get(route.slice(15)); return sha ? { object: { sha } } : miss(); }
    if (route === '/git/blobs') { const sha = await save(new Uint8Array(Buffer.from(body.content, 'base64'))); return { sha: spoil ? '0'.repeat(40) : sha }; }
    if (route.startsWith('/git/blobs/')) { const d = blobs.get(route.slice(11)); return d ? { content: to64(d) } : miss(); }
    if (route === '/git/trees') { const t = { ...(trees.get(body.base_tree) || {}) }; for (const e of body.tree) t[e.path] = e.sha || await save(new TextEncoder().encode(e.content)); const sha = hash(Object.entries(t).sort()); trees.set(sha, t); return { sha }; }
    if (route === '/git/commits') { const sha = hash([body, commits.size]); commits.set(sha, body); return { sha }; }
    if (route.startsWith('/git/commits/')) return { tree: { sha: commits.get(route.slice(13)).tree } };
    if (route === '/git/refs') { const name = body.ref.slice(11); if (refs.has(name)) throw fail(422); refs.set(name, body.sha); return {}; }
    if (route.startsWith('/git/refs/heads/')) { const name = route.slice(16); if (before) { const go = before; before = null; await go(); } if (body.force || !commits.get(body.sha).parents.includes(refs.get(name))) throw fail(422); refs.set(name, body.sha); return {}; }
    if (route.startsWith('/contents/')) {
      const tree = refs.has(query) && trees.get(commits.get(refs.get(query)).tree), name = route.slice(10);
      if (!tree) return miss();
      if (tree[name]) return JSON.parse(new TextDecoder().decode(blobs.get(tree[name])));
      const list = Object.entries(tree).filter(([p]) => p.startsWith(name + '/')).map(([p, sha]) => ({ type: 'file', name: p.slice(name.length + 1), sha }));
      return list.length ? list : miss();
    }
    throw fail(500);
  };
  const put = async (branch, name, value) => { const sha = await save(new TextEncoder().encode(JSON.stringify(value))), t = { [name]: sha }, tree = hash(Object.entries(t)); trees.set(tree, t); const c = hash([branch, tree]); commits.set(c, { tree, parents: [] }); refs.set(branch, c); };
  return { put, repo: { call, check: async () => { if (!isPrivate) throw new Error('공개 저장소'); } }, log, files: b => trees.get(commits.get(refs.get(b)).tree), blobs, commits, refs, raceOnce: go => { before = go; } };
}
