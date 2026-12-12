import { BOUQUETS, type Bouquet, type Channel } from '../types';
import { channelReceived as channelOn, topTraits, type Profile } from '../profile';
import { useState } from 'react';
import { Sheet } from './Sheet';
import { ChannelLogo } from './ChannelLogo';
import { askPermission, notificationsSupported } from '../notify';
import type { Account, Provider } from '../account';

interface Props {
  profile: Profile;
  channels: Channel[];
  onChange: (p: Profile) => void;
  onClose: () => void;
  account: Account | null;
  providers: Provider[];
  signingIn: boolean;
  onSignIn: (p: Provider) => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

/** Numéros de la TNT (Arcom, depuis le 6 juin 2025) */
const TNT_NUM: Record<string, number> = {
  'TF1.fr': 1, 'France2.fr': 2, 'France3.fr': 3, 'France4.fr': 4, 'France5.fr': 5, 'M6.fr': 6, 'Arte.fr': 7,
  'LaChaineParlementaire.fr': 8, 'W9.fr': 9, 'TMC.fr': 10, 'NT1.fr': 11, 'Gulli.fr': 12, 'BFMTV.fr': 13,
  'CNews.fr': 14, 'LCI.fr': 15, 'FranceInfo.fr': 16, 'CStar.fr': 17, 'T18.fr': 18, 'NOVO19.fr': 19,
  'TF1SeriesFilms.fr': 20, 'LEquipe21.fr': 21, '6ter.fr': 22, 'Numero23.fr': 23, 'RMCDecouverte.fr': 24, 'Cherie25.fr': 25,
};

export function Settings({ profile, channels, onChange, onClose, account, providers, signingIn, onSignIn, onSignOut, onDeleteAccount }: Props) {
  const [resetArmed, setResetArmed] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [denied, setDenied] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');
  const tastes = topTraits(profile, 8);
  const [signOutArmed, setSignOutArmed] = useState(false);

  const toggleChannel = (c: Channel) => {
    const on = channelOn(profile, c.id, c.bouquet);
    const excluded = { ...profile.excluded };
    const added = { ...profile.added };
    if (on) {
      delete added[c.id];
      if (profile.bouquets.includes(c.bouquet)) excluded[c.id] = true;
    } else {
      delete excluded[c.id];
      if (!profile.bouquets.includes(c.bouquet)) added[c.id] = true;
    }
    onChange({ ...profile, excluded, added });
  };

  /** Tout un groupe d'un coup : on passe par le bouquet et on efface les exceptions. */
  const setGroup = (b: Bouquet, list: Channel[], on: boolean) => {
    const excluded = { ...profile.excluded };
    const added = { ...profile.added };
    list.forEach((c) => {
      delete excluded[c.id];
      delete added[c.id];
    });
    const bouquets = on ? [...new Set([...profile.bouquets, b])] : profile.bouquets.filter((x) => x !== b);
    onChange({ ...profile, bouquets, excluded, added });
  };

  const tile = (c: Channel, num?: number) => {
    const on = channelOn(profile, c.id, c.bouquet);
    return (
      <button key={c.id} className={`ctile ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggleChannel(c)} title={c.name}>
        {num !== undefined && <span className="ctile__num">{num}</span>}
        <ChannelLogo channel={c} fallback={c.name} size="md" />
        <span className="ctile__name">{c.name}</span>
      </button>
    );
  };

  const tnt = channels.filter((c) => c.bouquet === 'tnt').sort((a, b) => (TNT_NUM[a.id] ?? 99) - (TNT_NUM[b.id] ?? 99));
  const tntCount = tnt.filter((c) => channelOn(profile, c.id, c.bouquet)).length;
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = norm(query.trim());
  const found = q ? channels.filter((c) => c.bouquet !== 'tnt' && norm(c.name).includes(q)) : [];

  return (
    <Sheet label="Réglages" onClose={onClose}>
        <h2 className="sheet__heading">Réglages</h2>

        {(account || providers.length > 0) && (
        <section className="account">
          {account ? (
            <>
              <div className="account__who">
                {account.avatar ? <img src={account.avatar} alt="" className="account__avatar" referrerPolicy="no-referrer" /> : <span className="account__avatar">{account.name[0]?.toUpperCase()}</span>}
                <span className="account__id">
                  <strong>{account.name}</strong>
                  <span className="muted small">{account.email}</span>
                  <span className="account__sync small">✓ Goûts, favorites et suivis synchronisés</span>
                </span>
              </div>
              <button className="link" onClick={() => (signOutArmed ? (setSignOutArmed(false), onSignOut()) : setSignOutArmed(true))}>
                {signOutArmed ? 'Confirmer : se déconnecter de cet appareil ?' : 'Se déconnecter'}
              </button>
            </>
          ) : (
            <>
              <p className="small">
                <strong>Garde tes goûts sur tous tes appareils.</strong>
                <span className="muted"> Tes favorites, suivis et alertes te suivent d'un téléphone à l'autre.</span>
              </p>
              {providers.includes('google') && (
              <button className="btn btn--wide btn--google" disabled={signingIn} onClick={() => onSignIn('google')}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
                {signingIn ? 'Connexion…' : 'Continuer avec Google'}
              </button>
              )}
              <p className="muted small">Facultatif : l'app marche aussi sans compte.</p>
            </>
          )}
        </section>
        )}
        <h3 className="eyebrow">Mes chaînes</h3>
        <p className="muted small">Touche un logo pour l'ajouter ou le retirer. Seules les chaînes allumées sont proposées.</p>

        <section className="group">
          <div className="group__head">
            <span className="stack-xs">
              <strong>TNT gratuite</strong>
              <span className="muted small">{tntCount} / {tnt.length} chaînes, dans l'ordre de ta télécommande</span>
            </span>
            <button className="link" onClick={() => setGroup('tnt', tnt, tntCount < tnt.length)}>
              {tntCount < tnt.length ? 'Tout' : 'Aucune'}
            </button>
          </div>
          <div className="ctiles">{tnt.map((c) => tile(c, TNT_NUM[c.id]))}</div>
        </section>

        <section className="group">
          <span className="stack-xs">
            <strong>Box et abonnements</strong>
            <span className="muted small">Canal+, Free, SFR, Orange, Bouygues… Ajoute seulement ce que tu reçois.</span>
          </span>
          <label className="search">
            <span aria-hidden>⌕</span>
            <input type="search" placeholder="Chercher une chaîne (ex. Ciné+, beIN, Disney)" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {q ? (
            found.length ? <div className="ctiles">{found.slice(0, 24).map((c) => tile(c))}</div> : <p className="muted small">Aucune chaîne trouvée.</p>
          ) : (
            <div className="themes">
              {BOUQUETS.filter((b) => b.id !== 'tnt').map((b) => {
                const list = channels.filter((c) => c.bouquet === b.id);
                if (list.length === 0) return null;
                const count = list.filter((c) => channelOn(profile, c.id, c.bouquet)).length;
                const open = !!expanded[b.id];
                return (
                  <div key={b.id} className={`theme ${open ? 'is-open' : ''}`}>
                    <button className="theme__row" aria-expanded={open} onClick={() => setExpanded({ ...expanded, [b.id]: !open })}>
                      <span className="theme__logos" aria-hidden>
                        {list.slice(0, 3).map((c) => <ChannelLogo key={c.id} channel={c} fallback={c.name} size="xs" />)}
                      </span>
                      <span className="stack-xs theme__txt">
                        <strong>{b.label}</strong>
                        <span className="muted small">{count > 0 ? `${count} ajoutée${count > 1 ? 's' : ''} sur ${list.length}` : `${list.length} chaînes`}</span>
                      </span>
                      <span className={`theme__chev ${count > 0 ? 'is-on' : ''}`} aria-hidden>{open ? '−' : '+'}</span>
                    </button>
                    {open && (
                      <>
                        <div className="theme__actions">
                          <button className="link" onClick={() => setGroup(b.id, list, true)}>Tout ajouter</button>
                          {count > 0 && <button className="link muted" onClick={() => setGroup(b.id, list, false)}>Tout retirer</button>}
                        </div>
                        <div className="ctiles">{list.map((c) => tile(c))}</div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="group">
          <strong>Rappels</strong>
          <label className="switch-row">
            <span className="stack-xs">
              <span>Notifications sur cet appareil</span>
              <span className="muted small">
                {notificationsSupported() ? 'Même app fermée (une fois l\'app installée sur ton écran d\'accueil)' : 'Non disponible dans ce navigateur'}
              </span>
            </span>
            <input
              type="checkbox"
              className="switch"
              disabled={!notificationsSupported()}
              checked={profile.notifyEnabled}
              onChange={async () => {
                if (profile.notifyEnabled) return onChange({ ...profile, notifyEnabled: false });
                const ok = await askPermission();
                onChange({ ...profile, notifyEnabled: ok });
                if (!ok) setDenied(true);
              }}
            />
          </label>
          {denied && <p className="muted small">Notifications refusées par le navigateur. Tu verras quand même les rappels dans l'app.</p>}
          <div className="stack-xs">
            <span className="small">Prévenir</span>
            <div className="chips">
              {[5, 10, 15, 30].map((m) => (
                <button key={m} className={`chip chip--plain ${profile.notifyBefore === m ? 'is-on' : ''}`} aria-pressed={profile.notifyBefore === m} onClick={() => onChange({ ...profile, notifyBefore: m })}>
                  {m} min avant
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="group">
          <strong>Émissions suivies</strong>
          {Object.keys(profile.followed).length === 0 ? (
            <p className="muted small">Ouvre une émission et touche « Suivre cette émission » : tu la verras en haut de l'app dès qu'elle passe.</p>
          ) : (
            <ul className="followed">
              {Object.entries(profile.followed).map(([key, f]) => (
                <li key={key}>
                  <span>{f.title}</span>
                  <label className="small">
                    <input
                      type="checkbox"
                      checked={f.notify}
                      onChange={() => onChange({ ...profile, followed: { ...profile.followed, [key]: { ...f, notify: !f.notify } } })}
                    />{' '}
                    Prévenir
                  </label>
                  <button
                    className="link"
                    onClick={() => {
                      const followed = { ...profile.followed };
                      delete followed[key];
                      onChange({ ...profile, followed });
                    }}
                  >
                    Retirer
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="group">
          <strong>Ce que l'app a compris de toi</strong>
          {tastes.length === 0 ? (
            <p className="muted small">Rien encore. Réagis aux films avec « J'aime » ou « Pas pour moi ».</p>
          ) : (
            <div className="tags">
              {tastes.map((t) => (
                <span key={t.kind + t.label} className={`tag ${t.weight > 0 ? 'tag--plus' : 'tag--minus'}`}>
                  {t.weight > 0 ? '+' : '−'} {t.label}
                </span>
              ))}
            </div>
          )}
          <button
            className="link"
            onClick={() => {
              if (!resetArmed) return setResetArmed(true);
              onChange({ ...profile, weights: {}, hidden: {}, signals: 0 });
              setResetArmed(false);
            }}
          >
            {resetArmed ? 'Confirmer : effacer mes goûts ?' : 'Effacer mes goûts'}
          </button>
        </section>
        {account && (
          <button
            className="link link--danger"
            onClick={() => {
              if (!deleteArmed) return setDeleteArmed(true);
              onDeleteAccount();
              setDeleteArmed(false);
            }}
          >
            {deleteArmed ? 'Confirmer : supprimer mon compte et mes données ?' : 'Supprimer mon compte'}
          </button>
        )}
        <p className="muted small center">
          <a href={`${import.meta.env.BASE_URL}confidentialite.html`} target="_blank" rel="noreferrer">Confidentialité</a>
          {' · '}
          Programmes : xmltvfr.fr · Films et séries : TMDB (cette app n'est ni approuvée ni certifiée par TMDB)
        </p>
    </Sheet>
  );
}
