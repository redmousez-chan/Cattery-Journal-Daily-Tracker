import React, { useEffect, useState } from 'react';
import { Heart, Settings, X } from 'lucide-react';
import type { AppLanguage, FamilyRoom } from '../types/journal';
import {
  buildFamilyWarmHugPayload,
  countMemberHugsReceivedToday,
  getApprovedFamilyMembersStatus,
  getMemberCheersReceivedToday,
  getMembersNeedingWarmthToday,
  type ResolvedFamilyMemberStatus,
} from '../utils/familyMemberStatus';
import { getFamilyMemberColor } from '../utils/familyMemberColors';

export interface FamilyCheerSenderInput {
  emoji: string;
  message: string;
  type?: 'hug' | 'cheer';
  toUid?: string;
  toName?: string;
  goalTitle?: string;
  fromUid?: string;
  fromName?: string;
}

/**
 * Compact warm care card for the Daily Sister card (Dashboard) and Daily Sister Modal.
 * Uses vertical flex-col layout (Row 1: avatar + full-width message, Row 2: comfortable button)
 * so Thai text never squeezes or breaks word-by-word beside the button.
 */
export const FamilyCareCompactCard: React.FC<{
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  todayKey: string;
  language?: AppLanguage;
  onSendFamilyCheer?: (input: FamilyCheerSenderInput) => Promise<void> | void;
}> = ({
  familyRoom = null,
  currentFamilyUid = '',
  todayKey,
  language = 'th',
  onSendFamilyCheer,
}) => {
  const isEn = language === 'en';
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});

  const membersNeedingWarmth = getMembersNeedingWarmthToday(
    familyRoom,
    todayKey,
    currentFamilyUid,
    language
  );

  if (!familyRoom || membersNeedingWarmth.length === 0) return null;

  const formatWarmthLine = (s: ResolvedFamilyMemberStatus): string => {
    const name = s.member.displayName;
    const moodPart =
      s.canShowMood && (s.moodShortLabel || s.moodEmoji)
        ? `${s.moodShortLabel || ''}${s.moodShortLabel && s.moodEmoji ? ' ' : ''}${s.moodEmoji || ''}`.trim()
        : '';

    if (isEn) {
      if (s.isRestingToday && moodPart) {
        return `${name} is taking a Rest Day today (${moodPart}) · Feel free to check in or send a warm hug.`;
      }
      if (s.isRestingToday) {
        return `${name} is taking a Rest Day today 🍃 · Feel free to check in or send a warm hug.`;
      }
      return `${name} seems ${moodPart || 'a bit tired'} today · Send a gentle hug or check in on them.`;
    }

    if (s.isRestingToday && moodPart) {
      return `${name} กำลังพักใจอยู่ (${moodPart}) · ลองถามไถ่หรือส่งกำลังใจให้กันได้นะ`;
    }
    if (s.isRestingToday) {
      return `${name} วันนี้กำลังพักใจอยู่ 🍃 · ลองถามไถ่หรือส่งกำลังใจให้กันได้นะ`;
    }
    return `${name} วันนี้ดู${moodPart || 'เหนื่อยล้า 🥺'} · ลองถามไถ่หรือส่งกำลังใจให้กันได้นะ`;
  };

  const handleSendHug = async (s: ResolvedFamilyMemberStatus) => {
    if (!onSendFamilyCheer) return;
    const payload = buildFamilyWarmHugPayload(s, language);
    await onSendFamilyCheer(payload);
    setSentMap((prev) => ({ ...prev, [s.member.uid]: true }));
    window.setTimeout(() => {
      setSentMap((prev) => ({ ...prev, [s.member.uid]: false }));
    }, 3200);
  };

  return (
    <div className="space-y-2.5">
      {membersNeedingWarmth.map((status) => {
        const wasSent = Boolean(sentMap[status.member.uid]);
        const memberColor = getFamilyMemberColor(status.member.uid, familyRoom);
        return (
          <div
            key={status.member.uid}
            className="rounded-2xl bg-gradient-to-r from-[#FFF7F1] via-[#FFFBF6] to-[#F2FAF5] dark:from-[#261D18] dark:via-[#221B17] dark:to-[#15231C] border border-amber-300/50 dark:border-amber-500/25 p-3.5 flex flex-col gap-2.5"
          >
            {/* Row 1: Avatar + full-width message */}
            <div className="flex items-start gap-2.5 w-full min-w-0">
              <span
                className="relative w-8 h-8 rounded-xl bg-white dark:bg-[#141D18] border-2 text-base flex items-center justify-center shrink-0 mt-0.5 shadow-2xs"
                style={{ borderColor: memberColor }}
                aria-hidden="true"
              >
                {status.member.avatarEmoji || '🐱'}
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#141D18]"
                  style={{ backgroundColor: memberColor }}
                />
              </span>
              <p className="text-[13px] sm:text-sm font-medium text-[#3D2E24] dark:text-[#F0E6DE] leading-relaxed flex-1 min-w-0 break-words">
                {formatWarmthLine(status)}
              </p>
            </div>

            {/* Row 2: Dedicated action button aligned right (never squeezes message text) */}
            {onSendFamilyCheer && (
              <div className="flex justify-end w-full">
                <button
                  type="button"
                  onClick={() => void handleSendHug(status)}
                  className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-[0.97] cursor-pointer ${
                    wasSent
                      ? 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#86CFA9] border border-[#2F6B4F]/30'
                      : 'bg-white dark:bg-[#141D18] border border-rose-400/45 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 shadow-2xs'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {wasSent
                      ? isEn
                        ? 'Hug Sent ✓'
                        : 'ส่งกำลังใจแล้ว ✓'
                      : isEn
                      ? 'Send Hug / Cheer'
                      : 'ส่งกอด / ส่งกำลังใจ'}
                  </span>
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Pop-up / Bottom Sheet showing every approved family member's avatar, nickname,
 * today's mood emoji/label (if shared), 🍃 Rest Day pill (if shared & active today),
 * today's received hugs count (🤍 N), and an instant "Send Hug / Cheer" button beside each member.
 */
export const FamilyMembersStatusModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  familyRoom: FamilyRoom | null;
  currentFamilyUid?: string;
  todayKey: string;
  language?: AppLanguage;
  onSendFamilyCheer?: (input: FamilyCheerSenderInput) => Promise<void> | void;
  onOpenFamilyManage?: () => void;
}> = ({
  isOpen,
  onClose,
  familyRoom,
  currentFamilyUid = '',
  todayKey,
  language = 'th',
  onSendFamilyCheer,
  onOpenFamilyManage,
}) => {
  const isEn = language === 'en';
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !familyRoom) return null;

  const membersStatus = getApprovedFamilyMembersStatus(
    familyRoom,
    todayKey,
    currentFamilyUid,
    language
  );
  const myReceivedToday = getMemberCheersReceivedToday(familyRoom, currentFamilyUid, todayKey);

  const handleSendCheer = async (s: ResolvedFamilyMemberStatus) => {
    if (!onSendFamilyCheer) return;
    const payload = buildFamilyWarmHugPayload(s, language);
    await onSendFamilyCheer(payload);
    setSentMap((prev) => ({ ...prev, [s.member.uid]: true }));
    window.setTimeout(() => {
      setSentMap((prev) => ({ ...prev, [s.member.uid]: false }));
    }, 2800);
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Family Members Status' : 'สถานะสมาชิกในบ้าน'}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg shrink-0" aria-hidden="true">
              🏡
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                {familyRoom.roomName}
              </h3>
              <p
                data-senior-keep-size="true"
                className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 leading-snug"
              >
                <span>
                  {isEn ? `${membersStatus.length} members` : `สมาชิก ${membersStatus.length} คน`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                  <span aria-hidden="true" className="font-bold">
                    ✓
                  </span>
                  <span>{isEn ? 'Active today' : 'เข้ามาวันนี้แล้ว'}</span>
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Members list + Today's received hugs summary */}
        <div className="p-4 space-y-3 overflow-y-auto overscroll-contain flex-1 pb-safe">
          {myReceivedToday.length > 0 && (
            <div className="rounded-2xl bg-rose-50/75 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-500/25 px-3.5 py-2.5 space-y-1.5">
              <div className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <span>🤍</span>
                <span>
                  {isEn
                    ? `Received ${myReceivedToday.length} warm hug${myReceivedToday.length > 1 ? 's' : ''} today`
                    : `วันนี้คุณได้รับกอดและกำลังใจ ${myReceivedToday.length} ครั้ง`}
                </span>
              </div>
              <div className="space-y-1">
                {myReceivedToday.slice(0, 3).map((cheer) => (
                  <p
                    key={cheer.id}
                    className="text-[11px] text-[#4E383D] dark:text-[#F0D9DE] leading-snug break-words"
                  >
                    <span className="font-semibold">{cheer.fromName}:</span> {cheer.emoji}{' '}
                    {cheer.message}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {membersStatus.map((status) => {
              const {
                member,
                isSelf,
                hasCheckedInToday,
                canShowMood,
                moodEmoji,
                moodShortLabel,
                isRestingToday,
              } = status;
              const hugsToday = countMemberHugsReceivedToday(familyRoom, member.uid, todayKey);
              const wasSent = Boolean(sentMap[member.uid]);
              const memberColor = getFamilyMemberColor(member.uid, familyRoom);
              return (
                <div
                  key={member.uid}
                  className={`rounded-2xl p-3 border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
                    isRestingToday
                      ? 'bg-emerald-50/75 dark:bg-emerald-950/25 border-emerald-300/45 dark:border-emerald-500/25'
                      : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/6 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className="relative w-10 h-10 rounded-2xl bg-white dark:bg-[#101714] border-2 text-xl flex items-center justify-center shrink-0"
                      style={{ borderColor: memberColor }}
                    >
                      {member.avatarEmoji || '🐱'}
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#101714]"
                        style={{ backgroundColor: memberColor }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: memberColor }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-[#1A2620] dark:text-white leading-snug break-words">
                          {member.displayName}
                        </span>
                        {hasCheckedInToday ? (
                          <span
                            title={isEn ? 'Active today' : 'เข้ามาวันนี้แล้ว'}
                            aria-label={isEn ? 'Active today' : 'เข้ามาวันนี้แล้ว'}
                            data-senior-keep-size="true"
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold leading-none shrink-0"
                          >
                            ✓
                          </span>
                        ) : (
                          <span
                            title={isEn ? 'Not active yet today' : 'ยังไม่เข้ามาวันนี้'}
                            aria-label={isEn ? 'Not active yet today' : 'ยังไม่เข้ามาวันนี้'}
                            className="inline-block w-2 h-2 rounded-full bg-black/15 dark:bg-white/20 shrink-0"
                          />
                        )}
                        {canShowMood && moodEmoji && (
                          <span
                            title={moodShortLabel || (isEn ? "Today's mood" : 'อารมณ์วันนี้')}
                            aria-label={moodShortLabel || (isEn ? "Today's mood" : 'อารมณ์วันนี้')}
                            className="text-sm leading-none shrink-0"
                          >
                            {moodEmoji}
                          </span>
                        )}
                        {isRestingToday && (
                          <span
                            title={isEn ? 'Rest Day' : 'วันพักใจ'}
                            aria-label={isEn ? 'Rest Day' : 'วันพักใจ'}
                            className="text-sm leading-none shrink-0"
                          >
                            🍃
                          </span>
                        )}
                        {isSelf && (
                          <span
                            data-senior-keep-size="true"
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0"
                          >
                            {isEn ? 'You' : 'คุณ'}
                          </span>
                        )}
                        {hugsToday > 0 && (
                          <span
                            data-senior-keep-size="true"
                            title={
                              isEn
                                ? `Received ${hugsToday} hugs/cheers today`
                                : `ได้รับกอด/กำลังใจวันนี้ ${hugsToday} ครั้ง`
                            }
                            className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md bg-rose-500/12 text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
                          >
                            🤍 {hugsToday}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {onSendFamilyCheer && (
                    <div className="flex justify-end sm:justify-start shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleSendCheer(status)}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-[0.97] cursor-pointer ${
                          wasSent
                            ? 'bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#86CFA9] border border-[#2F6B4F]/30'
                            : 'bg-white dark:bg-[#101714] border border-rose-400/35 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {wasSent
                            ? isEn
                              ? 'Sent ✓'
                              : 'ส่งแล้ว ✓'
                            : isSelf
                            ? isEn
                              ? 'Cheer Home'
                              : 'ส่งกำลังใจ'
                            : isEn
                            ? 'Send Hug'
                            : 'ส่งกอด'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer action */}
        {onOpenFamilyManage && (
          <div className="px-4 py-3 border-t border-black/6 dark:border-white/10 bg-[#FAF8F4]/70 dark:bg-[#111915]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFamilyManage();
              }}
              className="w-full min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>{isEn ? 'Family Space Settings' : 'ตั้งค่าพื้นที่ครอบครัว'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
