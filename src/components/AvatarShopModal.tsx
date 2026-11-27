import {useEffect} from 'react';
import {Check, Coins, Lock, Sparkles, X} from 'lucide-react';
import {AVATAR_CATALOG, getAvatarById, type AvatarItem, type PlayerProfile} from '../data/playerProfile';
import {AvatarPortrait} from './AvatarPortrait';
import {OwnerTag} from './OwnerTag';

interface AvatarShopModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  onUnlockAndEquip: (avatar: AvatarItem) => void;
  onEquip: (avatarId: string) => void;
}

export function AvatarShopModal({
  open,
  onClose,
  profile,
  onUnlockAndEquip,
  onEquip,
}: AvatarShopModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const equipped = getAvatarById(profile.equippedAvatarId);
  const isOwner = profile.role === 'owner';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-shop-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060e]/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1224] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/90 bg-[#0a0f1f] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-blue-400" aria-hidden="true" />
            <div>
              <h2 id="avatar-shop-title" className="font-display text-xl font-bold text-white">
                Avatar Shop
              </h2>
              <p className="text-xs text-slate-400">
                Unlock and equip avatars using Superbs. Earn Superbs by playing Shootout.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10">
              <Coins className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span className="font-mono text-sm font-semibold text-amber-200 tabular-nums">
                {profile.superbs.toLocaleString()} Superbs
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close avatar shop"
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Equipped Preview */}
        <div className="px-6 py-5 border-b border-slate-800/80 bg-[#090d1b] flex items-center gap-4">
          <AvatarPortrait avatarId={equipped.id} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-blue-300 font-medium">
                Currently Equipped · {profile.username}
              </p>
              {isOwner && <OwnerTag compact />}
            </div>
            <h3 className="font-display text-lg font-bold text-white">{equipped.name}</h3>
            <p className="text-xs text-slate-400">{equipped.tagline}</p>
          </div>
        </div>

        {/* Avatar Grid */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {AVATAR_CATALOG.map((item) => {
            const isOwnerExclusive = Boolean(item.ownerOnly);
            const isUnlocked = isOwnerExclusive
              ? isOwner
              : profile.unlockedAvatarIds.includes(item.id);
            const isEquipped = profile.equippedAvatarId === item.id;
            const canAfford = profile.superbs >= item.price;

            return (
              <div
                key={item.id}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-4 ${
                  isOwnerExclusive
                    ? isEquipped
                      ? 'border-amber-400 bg-[#171207]'
                      : 'border-amber-500/45 bg-[#12100a]'
                    : isEquipped
                      ? 'border-blue-500 bg-[#10162c]'
                      : 'border-slate-800/90 bg-[#10162c]'
                }`}
              >
                <div className="flex flex-col items-center text-center">
                  <AvatarPortrait avatarId={item.id} size="xl" />
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                    <h4 className="font-display text-base font-bold text-white">
                      {item.name}
                    </h4>
                    {isOwnerExclusive && <OwnerTag compact label="Owner Only" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-400 leading-snug">{item.tagline}</p>
                </div>

                <div>
                  <div className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-mono tabular-nums">
                    {isOwnerExclusive ? (
                      isOwner ? (
                        <span className="text-amber-300">Owner Unlocked</span>
                      ) : (
                        <span className="text-slate-400">Locked · Owners Only</span>
                      )
                    ) : isUnlocked ? (
                      <span className="text-emerald-300">Owned</span>
                    ) : (
                      <span className={canAfford ? 'text-amber-300' : 'text-slate-400'}>
                        {item.price.toLocaleString()} Superbs
                      </span>
                    )}
                  </div>

                  {isOwnerExclusive && !isOwner ? (
                    <button
                      type="button"
                      disabled
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800/80 text-slate-400 text-xs font-semibold cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Owners Only</span>
                    </button>
                  ) : isEquipped ? (
                    <button
                      type="button"
                      disabled
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800 text-blue-300 text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Equipped</span>
                    </button>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquip(item.id)}
                      className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isOwnerExclusive
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      Equip Avatar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUnlockAndEquip(item)}
                      disabled={!canAfford}
                      className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? `Buy (${item.price} Superbs)` : 'Not Enough Superbs'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
