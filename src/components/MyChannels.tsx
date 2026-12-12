import { useState } from 'react';
import type { Channel } from '../types';
import { channelReceived, type Profile } from '../profile';
import { Sheet } from './Sheet';
import { ChannelLogo } from './ChannelLogo';

/** Numéros de la TNT (Arcom, depuis le 6 juin 2025) */
const TNT_NUM: Record<string, number> = {
  'TF1.fr': 1, 'France2.fr': 2, 'France3.fr': 3, 'France4.fr': 4, 'France5.fr': 5, 'M6.fr': 6, 'Arte.fr': 7,
  'LaChaineParlementaire.fr': 8, 'W9.fr': 9, 'TMC.fr': 10, 'NT1.fr': 11, 'Gulli.fr': 12, 'BFMTV.fr': 13,
  'CNews.fr': 14, 'LCI.fr': 15, 'FranceInfo.fr': 16, 'CStar.fr': 17, 'T18.fr': 18, 'NOVO19.fr': 19,
  'TF1SeriesFilms.fr': 20, 'LEquipe21.fr': 21, '6ter.fr': 22, 'Numero23.fr': 23, 'RMCDecouverte.fr': 24, 'Cherie25.fr': 25,
};

type Cat = 'gen' | 'info' | 'cinema' | 'series' | 'sport' | 'jeunesse' | 'decouverte' | 'musique' | 'loisirs' | 'autres';

const CATS: { id: Cat; label: string }[] = [
  { id: 'gen', label: 'Généralistes' },
  { id: 'info', label: 'Info' },
  { id: 'cinema', label: 'Cinéma' },
  { id: 'series', label: 'Séries & divertissement' },
  { id: 'sport', label: 'Sport' },
  { id: 'jeunesse', label: 'Jeunesse' },
  { id: 'decouverte', label: 'Découverte' },
  { id: 'musique', label: 'Musique' },
  { id: 'loisirs', label: 'Maison & loisirs' },
  { id: 'autres', label: 'Autres chaînes' },
];

/** Chaînes de la TNT rangées à la main ; les autres suivent leur thème. */
const TNT_CAT: Record<string, Cat> = {
  'LaChaineParlementaire.fr': 'info', 'BFMTV.fr': 'info', 'CNews.fr': 'info', 'LCI.fr': 'info', 'FranceInfo.fr': 'info',
  'Gulli.fr': 'jeunesse', 'LEquipe21.fr': 'sport', 'RMCDecouverte.fr': 'decouverte', 'TF1SeriesFilms.fr': 'cinema',
  'CStar.fr': 'musique', 'Cherie25.fr': 'series', 'Numero23.fr': 'series', '6ter.fr': 'series', 'NOVO19.fr': 'series',
};

function catOf(c: Channel): Cat {
  if (c.bouquet === 'tnt') return TNT_CAT[c.id] ?? 'gen';
  const n = c.name.toLowerCase();
  if (c.bouquet === 'canal') {
    if (/sport|foot|ligue|premier league/.test(n)) return 'sport';
    if (/cin[ée]ma|box office|grand [ée]cran/.test(n)) return 'cinema';
    if (/s[ée]ries/.test(n)) return 'series';
    if (/docs/.test(n)) return 'decouverte';
    return 'gen';
  }
  const map: Partial<Record<Channel['bouquet'], Cat>> = {
    cineplus: 'cinema', cinema: 'cinema', series: 'series', sport: 'sport', jeunesse: 'jeunesse',
    decouverte: 'decouverte', musique: 'musique', info: 'info', lifestyle: 'loisirs',
  };
  return map[c.bouquet] ?? 'autres';
}

interface Props {
  profile: Profile;
  channels: Channel[];
  onChange: (p: Profile) => void;
  onClose: () => void;
}

/** Un seul endroit pour ses chaînes : celles qu'on reçoit (par catégorie) et ses favorites. */
export function MyChannels({ profile, channels, onChange, onClose }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({ gen: true });
  const [query, setQuery] = useState('');
  const received = (c: Channel) => channelReceived(profile, c.id, c.bouquet);
  const favCount = channels.filter((c) => profile.favorites[c.id] && received(c)).length;
  const onlyFav = profile.scope === 'favorites' && favCount > 0;

  /** Recevoir ou non une liste de chaînes, quel que soit leur bouquet. */
  const setReceived = (list: Channel[], on: boolean, base = profile) => {
    const excluded = { ...base.excluded };
    const added = { ...base.added };
    const favorites = { ...base.favorites };
    for (const c of list) {
      const inBouquet = base.bouquets.includes(c.bouquet);
      delete excluded[c.id];
      delete added[c.id];
      if (on && !inBouquet) added[c.id] = true;
      if (!on) {
        if (inBouquet) excluded[c.id] = true;
        delete favorites[c.id];
      }
    }
    const scope = Object.keys(favorites).length === 0 ? 'all' : base.scope;
    return { ...base, excluded, added, favorites, scope } as Profile;
  };

  const toggleFav = (c: Channel) => {
    const favorites = { ...profile.favorites };
    let next: Profile = profile;
    if (favorites[c.id]) delete favorites[c.id];
    else {
      favorites[c.id] = true;
      if (!received(c)) next = setReceived([c], true);
    }
    onChange({ ...next, favorites, scope: Object.keys(favorites).length === 0 ? 'all' : next.scope });
  };

  const sortCh = (a: Channel, b: Channel) =>
    (TNT_NUM[a.id] ?? 999) - (TNT_NUM[b.id] ?? 999) || a.name.localeCompare(b.name, 'fr');

  const tile = (c: Channel) => {
    const on = received(c);
    const fav = !!profile.favorites[c.id];
    const num = TNT_NUM[c.id];
    return (
      <div key={c.id} className={`ctile ${on ? 'is-on' : ''}`}>
        <button className="ctile__main" aria-pressed={on} title={on ? `Retirer ${c.name}` : `Ajouter ${c.name}`} onClick={() => onChange(setReceived([c], !on))}>
          {num !== undefined && <span className="ctile__num">{num}</span>}
          <ChannelLogo channel={c} fallback={c.name} size="md" />
          <span className="ctile__name">{c.name}</span>
        </button>
        <button className={`ctile__fav ${fav ? 'is-on' : ''}`} aria-pressed={fav} aria-label={fav ? `Retirer ${c.name} des favorites` : `Mettre ${c.name} en favorite`} onClick={() => toggleFav(c)}>
          {fav ? '★' : '☆'}
        </button>
      </div>
    );
  };

  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = norm(query.trim());
  const found = q ? channels.filter((c) => norm(c.name).includes(q)).sort(sortCh) : [];
  const total = channels.filter(received).length;

  return (
    <Sheet label="Mes chaînes" onClose={onClose}>
      <div className="stack">
        <div>
          <h2 className="sheet__heading">Mes chaînes</h2>
          <p className="muted small">
            Touche un logo pour dire que tu reçois la chaîne ({total} en ce moment). Touche l'étoile pour la mettre en favorite.
          </p>
        </div>

        <label className={`switch-row fav-only ${favCount === 0 ? 'is-disabled' : ''}`}>
          <span className="stack-xs">
            <strong>N'afficher que mes favorites</strong>
            <span className="muted small">{favCount === 0 ? 'Mets au moins une chaîne en favorite (☆)' : `${favCount} favorite${favCount > 1 ? 's' : ''}`}</span>
          </span>
          <input type="checkbox" className="switch" disabled={favCount === 0} checked={onlyFav} onChange={() => onChange({ ...profile, scope: onlyFav ? 'all' : 'favorites' })} />
        </label>

        <label className="search">
          <span aria-hidden>⌕</span>
          <input type="search" placeholder="Chercher une chaîne (ex. LCI, Ciné+, beIN)" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>

        {q ? (
          found.length ? <div className="ctiles">{found.slice(0, 32).map(tile)}</div> : <p className="muted small">Aucune chaîne trouvée.</p>
        ) : (
          <div className="themes">
            {CATS.map((cat) => {
              const list = channels.filter((c) => catOf(c) === cat.id).sort(sortCh);
              if (!list.length) return null;
              const count = list.filter(received).length;
              const isOpen = !!open[cat.id];
              return (
                <div key={cat.id} className={`theme ${isOpen ? 'is-open' : ''}`}>
                  <button className="theme__row" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [cat.id]: !isOpen })}>
                    <span className="theme__logos" aria-hidden>
                      {list.slice(0, 3).map((c) => <ChannelLogo key={c.id} channel={c} fallback={c.name} size="xs" />)}
                    </span>
                    <span className="stack-xs theme__txt">
                      <strong>{cat.label}</strong>
                      <span className="muted small">{count > 0 ? `${count} reçue${count > 1 ? 's' : ''} sur ${list.length}` : `${list.length} chaînes`}</span>
                    </span>
                    <span className={`theme__chev ${count > 0 ? 'is-on' : ''}`} aria-hidden>{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <>
                      <div className="theme__actions">
                        {count < list.length && <button className="link" onClick={() => onChange(setReceived(list, true))}>Tout ajouter</button>}
                        {count > 0 && <button className="link muted" onClick={() => onChange(setReceived(list, false))}>Tout retirer</button>}
                      </div>
                      <div className="ctiles">{list.map(tile)}</div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Sheet>
  );
}
