import PocketBase from 'pocketbase';
import type { Profile } from './profile';

/** Serveur de comptes (PocketBase sur Coolify). */
export const PB_URL = (import.meta.env.VITE_PB_URL as string | undefined) ?? 'https://mimo-api.garylegrill.com';
export const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);

export type Provider = 'google' | 'apple' | 'facebook';

export interface Account {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

const AVATAR_KEY = 'mimo.avatar';
const OAUTH_KEY = 'mimo.oauth';

export function currentAccount(): Account | null {
  const r = pb.authStore.isValid ? pb.authStore.record : null;
  if (!r) return null;
  let avatar: string | undefined = r.avatar ? pb.files.getURL(r, r.avatar, { thumb: '100x100' }) : undefined;
  try {
    avatar = avatar ?? localStorage.getItem(AVATAR_KEY) ?? undefined;
  } catch {
    /* rien */
  }
  return { id: r.id, name: (r.name as string) || (r.email as string)?.split('@')[0] || 'Moi', email: r.email as string, avatar };
}

/** Adresse de retour après Google : la page de l'app elle-même (déclarée dans la console Google). */
const redirectURL = () => `${location.origin}${import.meta.env.BASE_URL}`;

/** App Android (TWA) ou app installée : la fenêtre surgissante n'y revient pas, on passe par une redirection. */
function needsRedirect() {
  try {
    if (/[?&]app=android/.test(location.search) || localStorage.getItem('mimo.android') === '1') return true;
    return matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

async function afterAuth(res: { record: { id: string; name?: unknown }; meta?: unknown }) {
  const meta = (res.meta ?? {}) as { name?: string; avatarURL?: string };
  try {
    if (meta.avatarURL) localStorage.setItem(AVATAR_KEY, meta.avatarURL);
  } catch {
    /* rien */
  }
  if (!res.record.name && meta.name) {
    await pb.collection('users').update(res.record.id, { name: meta.name }).catch(() => {});
    await pb.collection('users').authRefresh().catch(() => {});
  }
  return currentAccount();
}

/**
 * Navigateur classique : fenêtre Google surgissante (renvoie le compte).
 * App Android ou installée : redirection vers Google puis retour sur l'app (renvoie null, finishSignIn termine).
 */
export async function startSignIn(provider: Provider): Promise<Account | null> {
  if (!needsRedirect()) {
    const res = await pb.collection('users').authWithOAuth2({ provider });
    return afterAuth(res);
  }
  const methods = await pb.collection('users').listAuthMethods();
  const p = methods.oauth2?.providers.find((x) => x.name === provider);
  if (!p) throw new Error('fournisseur indisponible');
  localStorage.setItem(OAUTH_KEY, JSON.stringify({ provider, state: p.state, codeVerifier: p.codeVerifier, at: Date.now() }));
  location.href = p.authURL + encodeURIComponent(redirectURL());
  return null;
}

/** Au retour de Google (?code=…&state=…) : termine la connexion. Renvoie null s'il n'y a rien à faire. */
export async function finishSignIn(): Promise<Account | null> {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  let saved: { provider: Provider; state: string; codeVerifier: string; at: number } | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(OAUTH_KEY) ?? 'null');
  } catch {
    saved = null;
  }
  if (!code && !q.get('error')) return null;
  localStorage.removeItem(OAUTH_KEY);
  history.replaceState(null, '', location.pathname);
  if (!code || !saved || saved.state !== q.get('state') || Date.now() - saved.at > 15 * 60_000) throw new Error('connexion annulée');
  const res = await pb.collection('users').authWithOAuth2Code(saved.provider, code, saved.codeVerifier, redirectURL());
  return afterAuth(res);
}

export function signOut() {
  pb.authStore.clear();
  try {
    localStorage.removeItem(AVATAR_KEY);
  } catch {
    /* rien */
  }
}

/** Fusion : on garde tout ce qui a été choisi d'un côté ou de l'autre (favorites, suivis, masqués…),
 * et les poids de goût du profil qui a le plus de réactions. */
export function mergeProfiles(local: Profile, remote: Profile): Profile {
  const base = remote.signals >= local.signals ? remote : local;
  return {
    ...base,
    favorites: { ...local.favorites, ...remote.favorites },
    followed: { ...local.followed, ...remote.followed },
    hidden: { ...local.hidden, ...remote.hidden },
    reminders: { ...local.reminders, ...remote.reminders },
  };
}

/** Récupère le profil enregistré sur le compte et le fusionne avec celui du téléphone. */
export async function pullProfile(local: Profile): Promise<Profile> {
  const acc = currentAccount();
  if (!acc) return local;
  const rec = await pb.collection('users').getOne(acc.id);
  const remote = rec.profile as Profile | null;
  if (!remote || remote.version !== 1) {
    await pushProfile(local);
    return local;
  }
  const merged = mergeProfiles(local, remote);
  await pushProfile(merged);
  return merged;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export async function pushProfile(p: Profile) {
  const acc = currentAccount();
  if (!acc) return;
  await pb.collection('users').update(acc.id, { profile: p });
}

/** Enregistre sur le compte, au plus une fois toutes les 2 secondes. */
export function schedulePush(p: Profile) {
  if (!currentAccount()) return;
  clearTimeout(timer);
  timer = setTimeout(() => pushProfile(p).catch(() => {}), 2000);
}

/** Fournisseurs de connexion réellement activés sur le serveur (vide tant que rien n'est configuré). */
export async function availableProviders(): Promise<Provider[]> {
  try {
    const m = await pb.collection('users').listAuthMethods();
    return (m.oauth2?.providers ?? []).map((p) => p.name as Provider);
  } catch {
    return [];
  }
}

/** Supprime le compte et tout ce qui y est enregistré. */
export async function deleteAccount() {
  const acc = currentAccount();
  if (!acc) return;
  await pb.collection('users').delete(acc.id);
  signOut();
}
