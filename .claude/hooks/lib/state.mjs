// État des garde-fous : dépôts git, instantanés des oracles, autorisations nominatives, journal.
//
// Tout est rangé sous `<projet>/.claude/hooks/` (gitignoré) où `<projet>` est CLAUDE_PROJECT_DIR
// (racine où la session a démarré, fournie par Claude Code) ou, à défaut, le checkout principal pour
// les hooks (stateRoot) et la racine git du dossier courant pour authorize.mjs (cliStateRoot, lot 45) :
// `state/snapshots/<clé>/`, `state/authorizations.json`, `state/violations/`, `audit.log`.
// La clé d'un sous-agent est son agent_id, celle de la session principale son session_id.

import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { classify, countMarkers, isOracle } from './policy.mjs';

const JUSTIFICATION_RE = /^Justification-test: \S+ \S/m;

function git(cwd, args, options = {}) {
  return execFileSync('git', ['-C', cwd, ...args], {
    encoding: options.encoding ?? 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** Chemin absolu normalisé : liens symboliques résolus sur le plus long préfixe existant. */
export function normalize(path) {
  const abs = resolve(path);
  let existing = abs;
  const tail = [];
  while (!existsSync(existing)) {
    const parent = dirname(existing);
    if (parent === existing) return abs;
    tail.unshift(existing.slice(parent.length + 1));
    existing = parent;
  }
  try {
    return join(realpathSync(existing), ...tail);
  } catch {
    return abs;
  }
}

const toplevelCache = new Map();

/** Racine git qui contient `path` (fichier ou dossier, existant ou non), ou null. */
export function toplevelOf(path) {
  let dir = normalize(path);
  while (!existsSync(dir) || !statSync(dir).isDirectory()) {
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  if (toplevelCache.has(dir)) return toplevelCache.get(dir);
  let top = null;
  try {
    top = normalize(git(dir, ['rev-parse', '--show-toplevel']).trim());
  } catch {
    top = null;
  }
  toplevelCache.set(dir, top);
  return top;
}

/** Chemin relatif POSIX de `abs` dans `top`, ou null s'il en sort. */
export function relativeTo(top, abs) {
  const rel = relative(top, normalize(abs));
  if (rel === '') return '.';
  if (rel.startsWith('..') || resolve(top, rel) !== normalize(abs)) return null;
  return rel.split(sep).join('/');
}

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function hashFile(path) {
  try {
    return sha256(readFileSync(path));
  } catch {
    return null;
  }
}

/** Fichiers suivis et non suivis (hors .gitignore) d'un dépôt. */
export function listFiles(top) {
  return git(top, ['ls-files', '-z', '-c', '-o', '--exclude-standard'])
    .split('\0')
    .filter((f) => f.length > 0);
}

export function untrackedFiles(top) {
  return git(top, ['ls-files', '-z', '-o', '--exclude-standard'])
    .split('\0')
    .filter((f) => f.length > 0);
}

// ---------------------------------------------------------------------------------------------
// Racine d'état, journal

/**
 * Checkout principal du dépôt qui contient `cwd` (le même pour tous ses worktrees), ou null.
 * `--git-common-dir` sans `--path-format=absolute` (git 2.31) : git 2.30 renvoyait l'option telle
 * quelle sur une ligne, et l'état partait dans un dossier « --path-format=absolute » du worktree.
 * Le chemin rendu est relatif au dossier de la commande (`top`) quand il n'est pas absolu.
 */
export function mainCheckoutOf(cwd) {
  const top = toplevelOf(cwd);
  if (!top) return null;
  try {
    const common = git(top, ['rev-parse', '--git-common-dir']).replace(/\n$/, '');
    if (common === '' || common.includes('\n')) return top;
    return normalize(dirname(resolve(top, common)));
  } catch {
    return top;
  }
}

/**
 * Racine de l'état : CLAUDE_PROJECT_DIR (identique pour tous les hooks d'une session, sous-agents
 * en worktree compris), sinon le checkout principal du dépôt courant (rejeu manuel d'un hook ; les
 * hooks de .claude/settings.json reçoivent toujours la variable). authorize.mjs lit cliStateRoot.
 */
export function stateRoot(cwd) {
  const project = process.env.CLAUDE_PROJECT_DIR;
  const root = project && existsSync(project) ? normalize(project) : mainCheckoutOf(cwd);
  if (!root)
    throw new Error("impossible de déterminer la racine du projet pour l'état des garde-fous");
  return join(root, '.claude', 'hooks', 'state');
}

/**
 * Racine de l'état pour les commandes lancées hors hook (authorize.mjs, lot 45) : CLAUDE_PROJECT_DIR
 * s'il est posé, sinon la racine git du dossier courant (`git rev-parse --show-toplevel`), jamais le
 * checkout principal d'office : lancé depuis un worktree sans la variable, l'ancien repli sur le
 * checkout principal rangeait l'autorisation là où les hooks du worktree ne la lisent pas. Une
 * variable posée sur un dossier absent, ou un dossier courant hors de tout dépôt sans variable, est
 * refusé avec un message plutôt que deviné. Rend `{ root, project, source }`.
 */
export function cliStateRoot(cwd) {
  const project = process.env.CLAUDE_PROJECT_DIR;
  if (project !== undefined && project !== '') {
    if (!existsSync(project) || !statSync(project).isDirectory())
      throw new Error(`CLAUDE_PROJECT_DIR désigne un dossier absent : ${project}`);
    const dir = normalize(project);
    return {
      root: join(dir, '.claude', 'hooks', 'state'),
      project: dir,
      source: 'CLAUDE_PROJECT_DIR',
    };
  }
  const top = toplevelOf(cwd);
  if (!top)
    throw new Error(
      `le dossier courant n'est dans aucun dépôt git (${cwd}) : lancer la commande depuis le ` +
        'worktree visé, ou poser CLAUDE_PROJECT_DIR=<worktree>',
    );
  return { root: join(top, '.claude', 'hooks', 'state'), project: top, source: 'dossier courant' };
}

export function auditPath(root) {
  return join(dirname(root), 'audit.log');
}

/** Ajoute une ligne JSON au journal d'audit (jamais d'exception : le journal ne bloque rien). */
export function audit(root, entry) {
  try {
    mkdirSync(dirname(auditPath(root)), { recursive: true });
    appendFileSync(
      auditPath(root),
      `${JSON.stringify({ ts: new Date().toISOString(), ...entry })}\n`,
    );
  } catch {
    // Le refus ou l'autorisation reste appliqué même si le journal est inaccessible.
  }
}

/**
 * Écriture atomique (fichier temporaire puis rename). L26-05 : l'élagage retire les dossiers
 * devenus vides (`carry/<clé>/`, `authorized-writes/<dépôt>/`) ; s'il en retire un entre la
 * création du dossier et le rename, l'écriture recommence (ENOENT), trois fois au plus.
 */
function writeJsonAtomic(path, data) {
  const text = `${JSON.stringify(data, null, 2)}\n`;
  for (let attempt = 1; ; attempt += 1) {
    const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    try {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(tmp, text);
      renameSync(tmp, path);
      return;
    } catch (error) {
      rmSync(tmp, { force: true });
      if (error?.code !== 'ENOENT' || attempt >= 3) throw error;
    }
  }
}

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

export function safeKey(key) {
  return key.replace(/[^A-Za-z0-9_.-]/g, '_');
}

// ---------------------------------------------------------------------------------------------
// Instantanés

function snapshotPath(root, key, top) {
  return join(root, 'snapshots', safeKey(key), `${sha256(top).slice(0, 16)}.json`);
}

/** Instantané existant pour (clé, dépôt), ou null. */
export function readSnapshot(root, key, top) {
  return readJson(snapshotPath(root, key, top), null);
}

/**
 * L25-03 : tests créés pendant la tâche d'une clé, reportés par sa fin de tâche réussie
 * (`state/carry/<clé>/<dépôt>.json`) vers son prochain instantané du même dépôt (agent repris).
 */
function carryPath(root, key, top) {
  return join(root, 'carry', safeKey(key), `${sha256(top).slice(0, 16)}.json`);
}

/**
 * Prend l'instantané des oracles d'un dépôt pour une clé, s'il n'existe pas encore (un instantané
 * n'est jamais écrasé : cela blanchirait une modification). Retourne l'instantané.
 * L25-03 : les tests que la même clé a créés lors d'une tâche précédente (report de sa fin de
 * tâche réussie) et qui n'ont pas changé depuis sont relevés dans `carried`, hors des oracles et
 * des fichiers non suivis : ils restent des tests créés pendant la tâche. Le report est consommé.
 */
export function ensureSnapshot(root, key, top) {
  const existing = readSnapshot(root, key, top);
  if (existing) {
    // L54 : signe de vie de l'agent, qui protège son instantané de l'élagage (pruneSnapshots).
    try {
      const seen = new Date();
      utimesSync(snapshotPath(root, key, top), seen, seen);
    } catch {
      // Retiré entre-temps : l'instantané lu reste valable pour cet appel.
    }
    return existing;
  }
  const carry = readJson(carryPath(root, key, top), null);
  const carried = {};
  if (carry && carry.key === key && carry.top === top && carry.tests) {
    for (const [rel, hash] of Object.entries(carry.tests)) {
      if (classify(rel) === 'test' && hash !== null && hashFile(join(top, rel)) === hash)
        carried[rel] = hash;
    }
  }
  const files = listFiles(top);
  const oracles = {};
  for (const rel of files) {
    if (isOracle(rel) && !(rel in carried)) oracles[rel] = hashFile(join(top, rel));
  }
  const untracked = {};
  for (const rel of untrackedFiles(top)) {
    if (!(rel in carried)) untracked[rel] = hashFile(join(top, rel));
  }
  let head = null;
  try {
    head = git(top, ['rev-parse', 'HEAD']).trim();
  } catch {
    head = null;
  }
  const snapshot = {
    key,
    top,
    head,
    created: new Date().toISOString(),
    oracles,
    untracked,
    carried,
  };
  writeJsonAtomic(snapshotPath(root, key, top), snapshot);
  rmSync(carryPath(root, key, top), { force: true });
  return snapshot;
}

/**
 * L25-03 : tests présents dans le dépôt qui n'existaient pas à l'instantané (créés pendant la
 * tâche, ou reportés d'une tâche précédente de la même clé), avec leur empreinte.
 */
export function createdTests(snapshot) {
  const created = {};
  for (const rel of listFiles(snapshot.top)) {
    if (classify(rel) !== 'test' || existedAtSnapshot(snapshot, rel)) continue;
    const hash = hashFile(join(snapshot.top, rel));
    if (hash !== null) created[rel] = hash;
  }
  return created;
}

/**
 * L25-03 : en fin de tâche réussie, avant la suppression de l'instantané, reporte les tests créés
 * pendant la tâche vers le prochain instantané de la même clé et du même dépôt (agent repris par
 * un message, nouveau tour de la session principale). Seule cette clé en profite, et seulement
 * pour un fichier resté identique.
 */
export function carryCreatedTests(root, key, snapshot) {
  const tests = createdTests(snapshot);
  const path = carryPath(root, key, snapshot.top);
  if (Object.keys(tests).length === 0) rmSync(path, { force: true });
  else writeJsonAtomic(path, { key, top: snapshot.top, ts: new Date().toISOString(), tests });
}

export function listSnapshots(root, key) {
  const dir = join(root, 'snapshots', safeKey(key));
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson(join(dir, f), null))
    .filter(Boolean);
}

export function dropSnapshots(root, key) {
  rmSync(join(root, 'snapshots', safeKey(key)), { recursive: true, force: true });
}

/** Supprime l'instantané d'un seul dépôt pour une clé. */
export function dropSnapshot(root, key, top) {
  rmSync(snapshotPath(root, key, top), { force: true });
}

/**
 * Worktrees enregistrés du dépôt du projet (`root` = `<projet>/.claude/hooks/state`). Sortie
 * `--porcelain` sans `-z` : l'option n'existe qu'à partir de git 2.36.
 */
function registeredWorktrees(root) {
  try {
    return git(resolve(root, '..', '..', '..'), ['worktree', 'list', '--porcelain'])
      .split('\n')
      .filter((line) => line.startsWith('worktree '))
      .map((line) => normalize(line.slice('worktree '.length)));
  } catch {
    return [];
  }
}

/**
 * État de la racine d'un instantané (BF-11) :
 * - 'ok'      : la racine est toujours le dépôt de l'instantané ;
 * - 'absent'  : le dossier a disparu ;
 * - 'retired' : le dossier existe mais n'est plus ce dépôt (plus de `.git`, ou
 *   `git rev-parse --show-toplevel` différent) et git ne le connaît plus comme worktree : worktree
 *   retiré dont un outil a recréé des fichiers (serveur `nuxt dev` orphelin…) ;
 * - 'broken'  : même symptôme alors que le worktree est toujours enregistré (`.git` retiré à la
 *   main) : signalé, car ce n'est pas un retrait.
 */
export function snapshotRootStatus(root, snapshot) {
  const { top } = snapshot;
  if (!existsSync(top)) return 'absent';
  if (existsSync(join(top, '.git')) && toplevelOf(top) === top) return 'ok';
  return registeredWorktrees(root).includes(top) ? 'broken' : 'retired';
}

// ---------------------------------------------------------------------------------------------
// Autorisations nominatives (créées par authorize.mjs depuis la session principale)

export function authorizationsPath(root) {
  return join(root, 'authorizations.json');
}

export function readAuthorizations(root) {
  const data = readJson(authorizationsPath(root), { grants: [] });
  return Array.isArray(data.grants) ? data.grants : [];
}

/** Écriture brute, sans verrou : réservée à updateAuthorizations (et aux tests qui préparent l'état). */
export function writeAuthorizations(root, grants) {
  writeJsonAtomic(authorizationsPath(root), { grants });
}

// L54 (point ouvert du lot 26) : cycle lecture, modification, écriture de authorizations.json.
// Deux processus simultanés (deux liaisons bound_to de sous-agents, ou une création pendant une
// liaison) relisaient chacun l'ancienne liste et l'un écrasait la modification de l'autre. Tout
// cycle passe par updateAuthorizations, sous un verrou par fichier `authorizations.json.lock`, créé
// de façon exclusive (flag `wx`, atomique) :
// - attente bornée (LOCK_WAIT_MS) par sommeil court, puis erreur : jamais d'attente infinie ;
// - verrou périmé (plus vieux que LOCK_STALE_MS : titulaire tué en pleine section, qui ne dure que
//   quelques millisecondes) repris : seul le détenteur de `….lock.reclaim` (créé de façon exclusive
//   lui aussi) le supprime, après avoir revérifié son âge, donc un verrou frais n'est pas retiré ;
//   un `.reclaim` périmé (repreneur tué) est supprimé à son tour ;
// - libération seulement si le fichier porte encore le jeton de ce processus.
// Les lectures sans modification (findAuthorization sans `consume`, list) ne prennent pas le verrou :
// l'écriture atomique (rename) leur donne toujours une liste entière.
export const LOCK_WAIT_MS = 10_000;
export const LOCK_STALE_MS = 30_000;

function lockPath(root) {
  return `${authorizationsPath(root)}.lock`;
}

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Âge d'un fichier en millisecondes, ou null s'il n'existe pas. */
function ageOf(path) {
  try {
    return Date.now() - statSync(path).mtimeMs;
  } catch {
    return null;
  }
}

/** Retire le verrou s'il est périmé, sous le verrou de reprise. */
function reclaimStaleLock(path) {
  if (!(ageOf(path) > LOCK_STALE_MS)) return;
  const guard = `${path}.reclaim`;
  try {
    writeFileSync(guard, '', { flag: 'wx' });
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    if (ageOf(guard) > LOCK_STALE_MS) rmSync(guard, { force: true });
    return;
  }
  try {
    // Revérifié sous le verrou de reprise : un autre repreneur a pu le remplacer entre-temps.
    if (ageOf(path) > LOCK_STALE_MS) rmSync(path, { force: true });
  } finally {
    rmSync(guard, { force: true });
  }
}

function acquireLock(root, waitMs) {
  const path = lockPath(root);
  const token = `${process.pid}-${randomBytes(8).toString('hex')}`;
  const deadline = Date.now() + waitMs;
  mkdirSync(dirname(path), { recursive: true });
  for (;;) {
    try {
      writeFileSync(path, token, { flag: 'wx' });
      return { path, token };
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }
    reclaimStaleLock(path);
    if (Date.now() >= deadline)
      throw new Error(`verrou de ${authorizationsPath(root)} toujours pris après ${waitMs} ms`);
    sleepMs(5 + Math.floor(Math.random() * 20));
  }
}

function releaseLock({ path, token }) {
  try {
    if (readFileSync(path, 'utf8') === token) rmSync(path, { force: true });
  } catch {
    // Verrou déjà repris comme périmé : rien à libérer.
  }
}

/**
 * Cycle lecture, modification, écriture sous verrou. `update(grants)` reçoit la liste relue sous le
 * verrou et rend la liste à écrire, ou null pour ne rien écrire. Rend la liste écrite (ou lue si
 * `update` rend null).
 */
export function updateAuthorizations(root, update, { waitMs = LOCK_WAIT_MS } = {}) {
  const lock = acquireLock(root, waitMs);
  try {
    const grants = readAuthorizations(root);
    const next = update(grants);
    if (next === null) return grants;
    writeAuthorizations(root, next);
    return next;
  } finally {
    releaseLock(lock);
  }
}

/** Glob simple (`*` dans un segment, `**` sur plusieurs) vers expression régulière. */
export function globToRegExp(glob) {
  let re = '';
  for (let k = 0; k < glob.length; k += 1) {
    const c = glob[k];
    if (c === '*' && glob[k + 1] === '*') {
      re += '.*';
      k += 1;
      if (glob[k + 1] === '/') k += 1;
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

function grantActive(g, now) {
  return !g.revoked && Date.parse(g.expires_at) > now;
}

function grantCovers(g, rel) {
  return g.paths.some((p) => globToRegExp(p).test(rel));
}

/**
 * Cherche une autorisation active pour (rôle, clé, portée, chemin). Une autorisation libre est liée
 * à la première clé (agent_id) qui l'utilise : elle devient nominative. `consume` enregistre ce
 * lien ; sans lui, la recherche ne modifie rien.
 */
export function findAuthorization(root, { role, key, scope, rel, consume = false }) {
  const search = (grants) =>
    grants.find(
      (g) =>
        g.agent === role &&
        g.scope === scope &&
        grantActive(g, Date.now()) &&
        (g.bound_to === null || g.bound_to === key) &&
        grantCovers(g, rel),
    );
  const grant = search(readAuthorizations(root));
  if (!(grant && consume && grant.bound_to === null)) return grant ?? null;
  // L54 : la liaison se refait sous verrou, sur la liste relue : une autre liaison ou création
  // simultanée est conservée, et une autorisation liée entre-temps à une autre clé n'est plus prise.
  let bound = null;
  updateAuthorizations(root, (grants) => {
    bound = search(grants) ?? null;
    if (bound === null || bound.bound_to !== null) return null;
    bound.bound_to = key;
    return grants;
  });
  return bound;
}

/** Autorisation (active ou expirée, non révoquée) déjà liée à cette clé et couvrant le chemin. */
export function usedAuthorization(root, { role, key, scope, rel }) {
  return (
    readAuthorizations(root).find(
      (g) =>
        g.agent === role &&
        g.scope === scope &&
        !g.revoked &&
        g.bound_to === key &&
        grantCovers(g, rel),
    ) ?? findAuthorization(root, { role, key, scope, rel })
  );
}

export function newGrantId() {
  return randomBytes(4).toString('hex');
}

// ---------------------------------------------------------------------------------------------
// Écritures autorisées (L25-04) : empreinte exacte du contenu produit par un Edit, MultiEdit ou
// Write qu'une autorisation a permis, relevée par le hook PreToolUse. La fin de tâche d'une autre
// clé n'alerte pas pour un oracle dont le contenu actuel est exactement celui-là.
// L26-05 : un fichier JSON par écriture, `state/authorized-writes/<dépôt>/<horodatage>-….json`
// (`<dépôt>` = 16 premiers caractères du sha256 de la racine), écrit de façon atomique et jamais
// réécrit : l'élagage le supprime sans verrou ni risque de perdre une écriture concurrente, et une
// vérification ne lit que les écritures de son dépôt. L'ancien journal `authorized-writes.jsonl`
// (lot 25) reste lu tant que l'élagage ne l'a pas converti.

function authorizedWritesDir(root) {
  return join(root, 'authorized-writes');
}

function legacyAuthorizedWritesPath(root) {
  return join(root, 'authorized-writes.jsonl');
}

function repoDirName(top) {
  return sha256(top).slice(0, 16);
}

function listDir(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

/** Relevé lisible : tous les champs que la vérification compare. */
function validWrite(w) {
  return (
    w !== null &&
    typeof w === 'object' &&
    ['top', 'rel', 'sha256', 'key', 'grant', 'scope', 'ts'].every(
      (field) => typeof w[field] === 'string',
    ) &&
    Number.isFinite(Date.parse(w.ts))
  );
}

/** Relevés lisibles d'un texte JSON Lines (ancien format) : [{ line, w }]. */
function parseWriteLines(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (line === '') continue;
    try {
      const w = JSON.parse(line);
      if (validWrite(w)) out.push({ line, w });
    } catch {
      // Ligne illisible (ou en cours d'écriture par un hook du lot 25) : ignorée.
    }
  }
  return out;
}

/**
 * Relève une écriture autorisée : { top, rel, sha256, key, role, grant, scope }. Jamais
 * d'exception : sans relevé, la fin de tâche d'une autre clé alerte, comme avant L25-04.
 */
export function recordAuthorizedWrite(root, entry) {
  try {
    const name = `${Date.now()}-${process.pid}-${randomBytes(4).toString('hex')}.json`;
    writeJsonAtomic(join(authorizedWritesDir(root), repoDirName(entry.top), name), {
      ts: new Date().toISOString(),
      ...entry,
    });
  } catch {
    // L'écriture reste autorisée ; seule l'attribution à cet agent sera impossible.
  }
}

/** Écritures autorisées relevées pour un dépôt, de la plus récente à la plus ancienne. */
export function readAuthorizedWrites(root, top) {
  const out = [];
  const dir = join(authorizedWritesDir(root), repoDirName(top));
  for (const file of listDir(dir)) {
    if (!file.endsWith('.json')) continue;
    const w = readJson(join(dir, file), null);
    if (validWrite(w) && w.top === top) out.push(w);
  }
  try {
    const legacy = readFileSync(legacyAuthorizedWritesPath(root), 'utf8');
    for (const { w } of parseWriteLines(legacy)) if (w.top === top) out.push(w);
  } catch {
    // Pas d'ancien journal : cas normal depuis sa conversion.
  }
  return out.sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
}

/**
 * Écriture autorisée d'une AUTRE clé que `key` qui a produit exactement le contenu `hash` de `rel`
 * dans `top`, depuis `since` (création de l'instantané vérifié), pour la portée `scope`, sous une
 * autorisation toujours connue, liée à cette clé et non révoquée ; ou null.
 */
export function authorizedWriteBy(root, { top, rel, hash, key, scope, since }) {
  const writes = readAuthorizedWrites(root, top);
  if (writes.length === 0) return null;
  const grants = readAuthorizations(root);
  const from = Date.parse(since);
  for (const w of writes) {
    if (
      w.top !== top ||
      w.rel !== rel ||
      w.sha256 !== hash ||
      w.key === key ||
      w.scope !== scope ||
      !(Date.parse(w.ts) >= from)
    )
      continue;
    const grant = grants.find((g) => g.id === w.grant);
    if (grant && !grant.revoked && grant.bound_to === w.key && grantCovers(grant, rel)) return w;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Élagage (L26-05) : écritures autorisées (L25-04) et reports de tests créés (L25-03) devenus
// inutiles. Lancé à chaque fin de tâche (guard.mjs, mode verify), après la vérification.

/** Délai de grâce après la fin (expiration ou révocation) d'une autorisation. */
export const WRITE_GRACE_MS = 24 * 60 * 60 * 1000;
/** Âge au-delà duquel le report d'une clé qui n'a pas repris est abandonné. */
export const CARRY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Autorisations, ou null si le fichier est absent ou illisible (rien n'est alors élagué par elles). */
function readAuthorizationsStrict(root) {
  try {
    const data = JSON.parse(readFileSync(authorizationsPath(root), 'utf8'));
    return data !== null && Array.isArray(data.grants) ? data.grants : null;
  } catch {
    return null;
  }
}

/** Fin d'une autorisation : révocation (si datée) ou expiration, la plus tôt des deux. */
function grantEnd(g) {
  const expires = Date.parse(g.expires_at);
  const revoked = g.revoked ? Date.parse(g.revoked_at) : Number.NaN;
  return Number.isFinite(revoked) ? Math.min(revoked, expires) : expires;
}

/**
 * Instantanés en cours (toutes clés), ou null si l'un d'eux est illisible : on ne peut alors pas
 * prouver qu'une écriture sous une autorisation expirée ne sert plus.
 */
function liveSnapshots(root) {
  const base = join(root, 'snapshots');
  const out = [];
  for (const dir of listDir(base)) {
    for (const file of listDir(join(base, dir))) {
      if (!file.endsWith('.json')) continue;
      const s = readJson(join(base, dir, file), null);
      if (s === null || typeof s.top !== 'string' || typeof s.key !== 'string') return null;
      out.push(s);
    }
  }
  return out;
}

/**
 * Motif de retrait d'une écriture autorisée, ou null si elle peut encore servir. Elle ne sert plus
 * (authorizedWriteBy ne la retiendrait jamais) si :
 * - elle est illisible, ou rangée hors du dossier de son dépôt ;
 * - son dépôt a disparu ou a été retiré (verify ignore et supprime les instantanés d'un tel dépôt) ;
 * - son autorisation est inconnue, ou révoquée, ou ne la couvre pas, depuis plus de WRITE_GRACE_MS ;
 * - son autorisation, valide pour elle, a expiré depuis plus de WRITE_GRACE_MS ET aucun instantané
 *   en cours d'une autre clé, sur le même dépôt, n'a été pris au plus tard à l'heure de l'écriture
 *   (un instantané plus récent, ou à venir, ne la retient pas : `w.ts >= since` est exigé).
 * Sans autorisations ou instantanés lisibles, seuls les deux premiers motifs s'appliquent.
 */
function writeUselessReason(w, dirName, { grants, snapshots, gone, now }) {
  if (!validWrite(w) || repoDirName(w.top) !== dirName) return 'illisible';
  if (gone(w.top)) return 'dépôt retiré';
  if (grants === null) return null;
  const g = grants.find((x) => x !== null && typeof x === 'object' && x.id === w.grant);
  if (!g) return now - Date.parse(w.ts) > WRITE_GRACE_MS ? 'autorisation inconnue' : null;
  if (!(now - grantEnd(g) > WRITE_GRACE_MS)) return null;
  const usable =
    !g.revoked && g.bound_to === w.key && Array.isArray(g.paths) && grantCovers(g, w.rel);
  if (!usable) return 'autorisation révoquée';
  if (snapshots === null) return null;
  const needed = snapshots.some(
    (s) =>
      s.top === w.top &&
      s.key !== w.key &&
      !gone(s.top) &&
      !(Date.parse(w.ts) < Date.parse(s.created)),
  );
  return needed ? null : 'autorisation expirée';
}

/** Fichier temporaire d'une écriture interrompue (plantage), plus vieux que le délai de grâce. */
function removeStaleTemp(path, now) {
  try {
    if (now - statSync(path).mtimeMs > WRITE_GRACE_MS) rmSync(path, { force: true });
  } catch {
    // Déjà retiré par un autre élagage.
  }
}

/** Dossier vide retiré ; un dossier où un hook vient d'écrire reste (ENOTEMPTY). */
function removeIfEmpty(dir) {
  try {
    rmdirSync(dir);
  } catch {
    // Non vide, ou déjà retiré.
  }
}

/**
 * Convertit l'ancien journal (lot 25) en fichiers : copie de chaque ligne lisible (nom tiré de son
 * empreinte, donc deux élagages concurrents produisent les mêmes fichiers), puis le journal est mis
 * de côté par un rename atomique, relu pour les lignes ajoutées entre-temps, et supprimé. Les
 * lecteurs voient toujours chaque ligne, dans le journal ou dans son fichier.
 */
function convertLegacyWrites(root) {
  const legacy = legacyAuthorizedWritesPath(root);
  const copy = (text) => {
    for (const { line, w } of parseWriteLines(text)) {
      const path = join(
        authorizedWritesDir(root),
        repoDirName(w.top),
        `legacy-${sha256(line).slice(0, 16)}.json`,
      );
      if (!existsSync(path)) writeJsonAtomic(path, w);
    }
  };
  let text;
  try {
    text = readFileSync(legacy, 'utf8');
  } catch {
    return;
  }
  copy(text);
  const moved = `${legacy}.${process.pid}.${randomBytes(4).toString('hex')}.converting`;
  try {
    renameSync(legacy, moved);
  } catch {
    return;
  }
  try {
    copy(readFileSync(moved, 'utf8'));
  } catch (error) {
    // Conversion interrompue : le journal reprend sa place pour rester lu, sauf s'il a été recréé.
    if (!existsSync(legacy)) renameSync(moved, legacy);
    throw error;
  }
  rmSync(moved, { force: true });
}

function pruneAuthorizedWrites(root, context) {
  convertLegacyWrites(root);
  const base = authorizedWritesDir(root);
  const removed = [];
  for (const dirName of listDir(base)) {
    const dir = join(base, dirName);
    for (const file of listDir(dir)) {
      const path = join(dir, file);
      if (!file.endsWith('.json')) {
        removeStaleTemp(path, context.now);
        continue;
      }
      // Un relevé n'est jamais réécrit : le supprimer ne peut pas effacer un relevé plus récent.
      const reason = writeUselessReason(readJson(path, null), dirName, context);
      if (reason === null) continue;
      rmSync(path, { force: true });
      removed.push(reason);
    }
    removeIfEmpty(dir);
  }
  return removed;
}

/**
 * Motif de retrait d'un report (L25-03), ou null s'il peut encore servir à la reprise de sa clé :
 * illisible ou rangé hors de sa clé et de son dépôt ; dépôt disparu ou retiré ; plus aucun test
 * reporté n'a l'empreinte relevée (ensureSnapshot n'en reprendrait aucun) ; plus vieux que
 * CARRY_MAX_AGE_MS (clé qui n'a pas repris : agent terminé, session close).
 */
function carryUselessReason(data, keyDir, file, { gone, now }) {
  if (
    data === null ||
    typeof data !== 'object' ||
    typeof data.key !== 'string' ||
    typeof data.top !== 'string' ||
    data.tests === null ||
    typeof data.tests !== 'object' ||
    safeKey(data.key) !== keyDir ||
    `${repoDirName(data.top)}.json` !== file
  )
    return 'illisible';
  if (gone(data.top)) return 'dépôt retiré';
  if (!(now - Date.parse(data.ts) <= CARRY_MAX_AGE_MS)) return 'trop ancien';
  const alive = Object.entries(data.tests).some(
    ([rel, hash]) =>
      classify(rel) === 'test' && hash !== null && hashFile(join(data.top, rel)) === hash,
  );
  return alive ? null : 'tests disparus';
}

/**
 * Retire un report s'il est toujours inutile au moment du retrait : la fin de tâche de sa clé peut
 * le remplacer entre-temps (rename atomique). Il est mis de côté par un rename, réévalué, puis
 * supprimé, ou remis en place par un lien qui échoue si un report plus récent l'a déjà remplacé.
 */
function removeCarryIfStillUseless(path, keyDir, file, context) {
  const moved = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.prune`;
  try {
    renameSync(path, moved);
  } catch {
    return null;
  }
  const reason = carryUselessReason(readJson(moved, null), keyDir, file, context);
  if (reason === null) {
    try {
      linkSync(moved, path);
    } catch {
      // Un report plus récent est déjà en place : il l'emporte.
    }
  }
  rmSync(moved, { force: true });
  return reason;
}

function pruneCarry(root, context) {
  const base = join(root, 'carry');
  const removed = [];
  for (const keyDir of listDir(base)) {
    const dir = join(base, keyDir);
    for (const file of listDir(dir)) {
      const path = join(dir, file);
      if (!file.endsWith('.json')) {
        removeStaleTemp(path, context.now);
        continue;
      }
      if (carryUselessReason(readJson(path, null), keyDir, file, context) === null) continue;
      const reason = removeCarryIfStillUseless(path, keyDir, file, context);
      if (reason !== null) removed.push(reason);
    }
    removeIfEmpty(dir);
  }
  return removed;
}

/**
 * L54 : un agent tué avant sa fin de tâche laisse son instantané (`state/snapshots/<clé>/`) : aucune
 * fin de tâche ne le supprimera. Il est retiré après SNAPSHOT_MAX_AGE_MS sans signe de vie : date du
 * fichier, rafraîchie par ensureSnapshot à chaque appel d'outil qui consulte le dépôt (ou date de
 * création relevée, si elle est plus récente). Un agent actif n'est donc pas touché, même ancien.
 * Limite : un agent inactif plus de SNAPSHOT_MAX_AGE_MS puis repris refait un instantané.
 * Chaque retrait est journalisé (`pruned-snapshot`).
 */
export const SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// L'inactivité se mesure à l'horloge réelle (`snapshotsNow`), distincte du `now` simulé des autres
// élagages : un temps simulé ne doit pas faire passer pour orphelin un agent vivant.

function pruneSnapshots(root, now) {
  const base = join(root, 'snapshots');
  const removed = [];
  for (const keyDir of listDir(base)) {
    const dir = join(base, keyDir);
    // Revue de la PR 60 : une fin de tâche refusée garde exprès son instantané (L25-03) et consigne
    // la violation ; l'élaguer laisserait une reprise tardive prendre un instantané déjà modifié et
    // effacer la violation à sa prochaine fin de tâche « propre ». Gardé tant qu'elle existe.
    if (existsSync(join(root, 'violations', `${keyDir}.json`))) continue;
    for (const file of listDir(dir)) {
      if (!file.endsWith('.json')) continue;
      const path = join(dir, file);
      const s = readJson(path, null);
      const created = s !== null && typeof s === 'object' ? Date.parse(s.created) : Number.NaN;
      let seen;
      try {
        seen = statSync(path).mtimeMs;
      } catch {
        continue;
      }
      if (Number.isFinite(created)) seen = Math.max(seen, created);
      if (!(now - seen > SNAPSHOT_MAX_AGE_MS)) continue;
      rmSync(path, { force: true });
      const reason = Number.isFinite(created) ? 'orphelin' : 'illisible';
      audit(root, { event: 'pruned-snapshot', key: s?.key ?? keyDir, top: s?.top, reason });
      removed.push(reason);
    }
    removeIfEmpty(dir);
  }
  return removed;
}

/**
 * L26-05 : élague `state/authorized-writes/` (et convertit l'ancien journal), `state/carry/` et,
 * depuis L54, les instantanés orphelins.
 * Ne retire jamais une écriture qu'une vérification en cours pourrait retenir, ni un report
 * récent dont un test a toujours son empreinte. Retourne le nombre de fichiers retirés par motif.
 */
export function pruneState(root, { now = Date.now(), snapshotsNow = Date.now() } = {}) {
  const status = new Map();
  const gone = (top) => {
    if (!status.has(top)) {
      const s = snapshotRootStatus(root, { top });
      status.set(top, s === 'absent' || s === 'retired');
    }
    return status.get(top);
  };
  const context = {
    grants: readAuthorizationsStrict(root),
    snapshots: liveSnapshots(root),
    gone,
    now,
  };
  const count = (reasons) => reasons.reduce((acc, r) => ({ ...acc, [r]: (acc[r] ?? 0) + 1 }), {});
  return {
    writes: count(pruneAuthorizedWrites(root, context)),
    carry: count(pruneCarry(root, context)),
    snapshots: count(pruneSnapshots(root, snapshotsNow)),
  };
}

// ---------------------------------------------------------------------------------------------
// Vérification de fin de tâche

/** Contenu d'un fichier à un commit (ou null s'il n'y existe pas). */
function showAt(top, commit, rel) {
  if (!commit) return null;
  try {
    return git(top, ['show', `${commit}:${rel}`]);
  } catch {
    return null;
  }
}

/** Empreinte sha256 d'un fichier à un commit (ou null s'il n'y existe pas). */
function hashAt(top, commit, rel) {
  if (!commit) return null;
  try {
    return sha256(git(top, ['show', `${commit}:${rel}`], { encoding: 'buffer' }));
  } catch {
    return null;
  }
}

/** Fichiers d'un commit (liste vide si le commit est absent ou illisible). */
function filesAt(top, commit) {
  if (!commit) return [];
  try {
    return git(top, ['ls-tree', '-r', '-z', '--name-only', commit])
      .split('\0')
      .filter((f) => f.length > 0);
  } catch {
    return [];
  }
}

/**
 * L14-12 : vrai si `rel` existait quand l'instantané a été pris (oracle relevé, fichier du commit
 * `head` ou fichier non suivi relevé), même si la politique d'alors ne le classait pas oracle : un
 * fichier devenu test depuis (politique élargie par une fusion) est un test existant, pas un
 * nouveau test.
 */
export function existedAtSnapshot(snapshot, rel) {
  // L25-03 : test créé par la même clé lors d'une tâche précédente, inchangé depuis.
  if (rel in (snapshot.carried ?? {})) return false;
  if (rel in snapshot.oracles || rel in (snapshot.untracked ?? {})) return true;
  if (!snapshot.head) return false;
  try {
    git(snapshot.top, ['cat-file', '-e', `${snapshot.head}:${rel}`]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Vrai si la modification de `rel` depuis `base` (tête de l'instantané) est commitée avec une ligne
 * Justification-test : contenu du disque identique à HEAD, et un commit de `base..HEAD` qui touche
 * `rel` porte la ligne (même règle que scripts/ci/check-tests-integrity.sh). Si l'historique a été
 * réécrit depuis l'instantané (`base` n'est plus ancêtre de HEAD), voir justifiedAfterRewrite.
 */
export function committedWithJustification(top, base, rel) {
  if (!base) return false;
  const atHead = showAt(top, 'HEAD', rel);
  const onDisk = existsSync(join(top, rel)) ? readFileSync(join(top, rel), 'utf8') : null;
  if (atHead !== onDisk) return false;
  try {
    git(top, ['merge-base', '--is-ancestor', base, 'HEAD']);
  } catch {
    return justifiedAfterRewrite(top, base, rel);
  }
  const messages = git(top, ['log', '--format=%B%x00', `${base}..HEAD`, '--', rel]);
  return JUSTIFICATION_RE.test(messages);
}

/**
 * L25-02 (L19-06) : historique réécrit depuis l'instantané (`git reset` puis de nouveaux commits,
 * rebase : `base` n'est plus ancêtre de HEAD). Les commits de HEAD non atteignables depuis la base
 * commune (`git merge-base base HEAD`) sont ceux de la branche réécrite. Le fichier n'est accepté
 * que si son contenu à HEAD (identique au disque, vérifié par l'appelant) est exactement celui
 * qu'un de ces commits, portant une ligne Justification-test, lui a donné : un commit non justifié
 * qui le change ensuite, un commit justifié de l'historique abandonné ou d'avant la base commune ne
 * comptent pas. Un fichier supprimé est accepté si un de ces commits justifiés l'a supprimé. Sans
 * base commune (historique sans lien, tête de l'instantané disparue) : refus.
 */
function justifiedAfterRewrite(top, base, rel) {
  let fork;
  let log;
  try {
    fork = git(top, ['merge-base', base, 'HEAD']).trim();
    log = git(top, ['log', '--full-history', '--format=%H%x00%B%x00', `${fork}..HEAD`, '--', rel]);
  } catch {
    return false;
  }
  const target = hashAt(top, 'HEAD', rel);
  const parts = log.split('\0');
  for (let k = 0; k + 1 < parts.length; k += 2) {
    if (JUSTIFICATION_RE.test(parts[k + 1]) && hashAt(top, parts[k].trim(), rel) === target)
      return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// L78-01 : commits publiés. Une avance rapide (ou la fusion par pull request) de develop apporte
// des commits déjà passés par la CI, la revue et la recette ; un oracle qu'ils créent ou modifient
// n'est pas un changement de la tâche. Preuve de publication : la branche telle que le dépôt
// distant `origin` l'annonce (`git ls-remote`), jamais la référence locale `refs/remotes/origin/*`,
// que les hooks ne protègent pas (git update-ref, git fetch <autre source> <src>:<dst>… ne refusent
// que la branche locale main) et qu'un agent pourrait donc pointer sur son propre commit. L'URL de
// `origin` est, elle, hors de portée des agents (git remote, remote.*, url.*, .git/config refusés).

/** Branches publiées : seules develop et main reçoivent des commits revus (fusion par PR, Julien). */
export const PUBLISHED_BRANCHES = ['develop', 'main'];
/** Délai d'un appel au dépôt distant ; au-delà, la publication n'est pas prouvée (refus). */
export const REMOTE_TIMEOUT_MS = 20_000;

/** git vers le dépôt distant : aucune invite (terminal, askpass), délai borné. */
function remoteGit(top, args) {
  return execFileSync('git', ['-C', top, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    timeout: REMOTE_TIMEOUT_MS,
    killSignal: 'SIGKILL',
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_ASKPASS: '/bin/false',
      SSH_ASKPASS: '/bin/false',
      SSH_ASKPASS_REQUIRE: 'never',
    },
  });
}

function hasCommit(top, commit) {
  try {
    git(top, ['cat-file', '-e', `${commit}^{commit}`]);
    return true;
  } catch {
    return false;
  }
}

function isAncestor(top, ancestor, descendant) {
  try {
    git(top, ['merge-base', '--is-ancestor', ancestor, descendant]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Branche publiée (develop ou main, telle que `origin` l'annonce) qui contient `commit`, ou null.
 * Si la tête annoncée n'est pas encore dans le dépôt local, ses objets sont récupérés sans écrire
 * aucune référence (`--refmap=` vide, `--no-write-fetch-head`). Dépôt distant injoignable,
 * illisible ou trop lent : null (la vérification reste celle d'avant, fail-closed).
 */
export function publishedTip(top, commit) {
  let listing;
  try {
    listing = remoteGit(top, [
      'ls-remote',
      'origin',
      ...PUBLISHED_BRANCHES.map((b) => `refs/heads/${b}`),
    ]);
  } catch {
    return null;
  }
  for (const line of listing.split('\n')) {
    const [tip, ref] = line.split('\t');
    const branch = PUBLISHED_BRANCHES.find((b) => ref === `refs/heads/${b}`);
    if (branch === undefined || !/^[0-9a-f]{40}([0-9a-f]{24})?$/.test(tip)) continue;
    if (!hasCommit(top, tip)) {
      try {
        remoteGit(top, [
          'fetch',
          '--quiet',
          '--no-tags',
          '--no-write-fetch-head',
          '--no-auto-gc',
          '--no-recurse-submodules',
          '--refmap=',
          'origin',
          `refs/heads/${branch}`,
        ]);
      } catch {
        continue;
      }
    }
    if (hasCommit(top, tip) && isAncestor(top, commit, tip)) return { branch, tip };
  }
  return null;
}

/**
 * L78-01 : vrai changement de `rel` apporté par des commits publiés depuis `base` (tête de
 * l'instantané), ou null. Exige : contenu du disque identique à HEAD (absent des deux pour une
 * suppression), différent de celui de `base` (le changement vient des commits, pas de l'arbre de
 * travail), `base` ancêtre de HEAD (avance rapide : un retour en arrière vers un ancien commit
 * publié n'est pas couvert), et HEAD contenu dans une branche publiée (`tipOf`, publishedTip
 * mémorisé par l'appelant). Un commit local non publié, un fichier non suivi ou un contenu modifié
 * après l'avance rapide restent donc signalés.
 */
export function publishedChange(top, base, rel, tipOf = (commit) => publishedTip(top, commit)) {
  if (!base) return null;
  const abs = join(top, rel);
  const onDisk = existsSync(abs) ? (hashFile(abs) ?? 'illisible') : null;
  const target = hashAt(top, 'HEAD', rel);
  if (onDisk !== target || target === hashAt(top, base, rel)) return null;
  let head;
  try {
    head = git(top, ['rev-parse', '--verify', 'HEAD^{commit}']).trim();
  } catch {
    return null;
  }
  if (!isAncestor(top, base, head)) return null;
  const published = tipOf(head);
  return published === null ? null : { ...published, head };
}

/**
 * Compare l'état d'un dépôt à son instantané. Retourne la liste des violations :
 * { rel, problem } pour chaque oracle modifié, supprimé ou créé (configuration) sans autorisation
 * ni commit justifié, et pour chaque marqueur ajouté.
 */
export function verifySnapshot(root, snapshot, { role, key }) {
  const { top, head, oracles, untracked } = snapshot;
  const carried = snapshot.carried ?? {};
  const violations = [];
  const status = snapshotRootStatus(root, snapshot);
  if (status === 'absent' || status === 'retired') return violations;
  if (status === 'broken') {
    return [
      {
        rel: '.git',
        problem:
          "la racine de l'instantané n'est plus un dépôt git alors que le worktree reste enregistré " +
          '(retirer le worktree par git worktree remove, ou restaurer son .git)',
      },
    ];
  }

  // L25-04 : contenu actuel exactement produit par l'écriture autorisée d'une autre clé depuis
  // l'instantané (un fichier supprimé n'a pas de contenu : jamais couvert). L'attribution est
  // journalisée ; la fin de tâche de l'agent autorisé reste vérifiée par sa propre autorisation.
  const byOther = (rel, scope) => {
    const now = hashFile(join(top, rel));
    if (now === null) return false;
    const w = authorizedWriteBy(root, { top, rel, hash: now, key, scope, since: snapshot.created });
    if (w === null) return false;
    audit(root, {
      event: 'attributed',
      role,
      key,
      rel,
      top,
      by: w.key,
      by_role: w.role,
      grant: w.grant,
      scope,
    });
    return true;
  };
  // L78-01 : contenu exactement apporté par des commits publiés (avance rapide de develop). Le
  // dépôt distant n'est interrogé qu'une fois par tête, et seulement pour un oracle candidat.
  const tips = new Map();
  const tipOf = (commit) => {
    if (!tips.has(commit)) tips.set(commit, publishedTip(top, commit));
    return tips.get(commit);
  };
  const fromPublished = (rel, scope) => {
    const p = publishedChange(top, head, rel, tipOf);
    if (p === null) return false;
    audit(root, {
      event: 'attributed-published',
      role,
      key,
      rel,
      top,
      branch: `origin/${p.branch}`,
      tip: p.tip,
      head: p.head,
      scope,
    });
    return true;
  };
  const allowed = (rel, scope) =>
    usedAuthorization(root, { role, key, scope, rel }) !== null ||
    committedWithJustification(top, head, rel) ||
    byOther(rel, scope) ||
    fromPublished(rel, scope);

  const current = new Set(listFiles(top));
  for (const [rel, before] of Object.entries(oracles)) {
    const now = hashFile(join(top, rel));
    if (now === before) continue;
    const scope = classify(rel) === 'test' ? 'tests' : 'config';
    if (!allowed(rel, scope)) {
      violations.push({ rel, problem: now === null ? 'oracle supprimé' : 'oracle modifié' });
    }
  }
  for (const rel of current) {
    const kind = classify(rel);
    if (kind === null || kind === 'state' || rel in oracles) continue;
    // BF-10 : absent des oracles de l'instantané ne veut pas dire créé. La politique a pu s'élargir
    // depuis (hooks lancés du checkout principal, mis à jour par une fusion) : un fichier qui a le
    // contenu qu'il avait à l'instantané (commit `head`, ou fichier non suivi relevé) est inchangé.
    const now = hashFile(join(top, rel));
    const atHead = hashAt(top, head, rel);
    if (now !== null && (now === atHead || now === untracked[rel])) continue;
    // L25-03 : un test reporté d'une tâche précédente de la même clé est un test créé.
    const existed = (atHead !== null || rel in untracked) && !(rel in carried);
    if (kind === 'test') {
      // L14-12 : un test créé pendant la tâche est permis ; un fichier devenu test depuis
      // l'instantané, qui existait déjà, est un test existant.
      if (existed && !allowed(rel, 'tests')) violations.push({ rel, problem: 'oracle modifié' });
      continue;
    }
    if (allowed(rel, 'config')) continue;
    violations.push({
      rel,
      problem: existed ? 'oracle modifié' : 'configuration de test ou garde-fou créé',
    });
  }
  // L14-12 : un fichier devenu test depuis l'instantané et supprimé depuis.
  for (const rel of new Set([...filesAt(top, head), ...Object.keys(untracked ?? {})])) {
    if (current.has(rel) || rel in oracles || rel in carried || classify(rel) !== 'test') continue;
    if (!allowed(rel, 'tests')) violations.push({ rel, problem: 'oracle supprimé' });
  }

  // Marqueurs ajoutés dans les fichiers changés depuis l'instantané (commités ou non).
  let changed = [];
  try {
    changed = head ? git(top, ['diff', '--name-only', '-z', head]).split('\0').filter(Boolean) : [];
  } catch {
    changed = [];
  }
  for (const rel of untrackedFiles(top)) {
    if (untracked[rel] !== hashFile(join(top, rel))) changed.push(rel);
  }
  for (const rel of new Set(changed)) {
    const abs = join(top, rel);
    if (!existsSync(abs) || statSync(abs).size > 2 * 1024 * 1024) continue;
    const after = countMarkers(readFileSync(abs, 'utf8'));
    const before = countMarkers(showAt(top, head, rel) ?? '');
    if (after.forbidden > before.forbidden) {
      violations.push({
        rel,
        problem: `marqueur interdit ajouté (${[...after.kinds].join(', ')})`,
      });
    }
    if (after.fails > before.fails && !allowed(rel, 'fails')) {
      violations.push({ rel, problem: 'test en échec attendu ajouté sans autorisation' });
    }
  }
  return violations;
}

// ---------------------------------------------------------------------------------------------
// Violations en attente de signalement à l'orchestrateur

export function recordViolations(root, key, role, violations) {
  writeJsonAtomic(join(root, 'violations', `${safeKey(key)}.json`), {
    key,
    role,
    reported: false,
    ts: new Date().toISOString(),
    violations,
  });
}

export function pendingViolations(root) {
  const dir = join(root, 'violations');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ file: join(dir, f), data: readJson(join(dir, f), null) }))
    .filter((v) => v.data && !v.data.reported);
}

export function markReported(file, data) {
  writeJsonAtomic(file, { ...data, reported: true });
}

export function clearViolations(root, key) {
  rmSync(join(root, 'violations', `${safeKey(key)}.json`), { force: true });
}
