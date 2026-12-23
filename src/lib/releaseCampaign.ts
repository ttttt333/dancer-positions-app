/**
 * 世界向けリリースキャンペーン
 * true のあいだは全ユーザーに PRO 相当機能を開放する。
 * 2027年3月末まで無料開放し、2027年4月から通常料金体系に戻す。
 * 終了時は ACTIVE を false にし、migration 017 を down する。
 */

export const RELEASE_CAMPAIGN_ACTIVE = true;

/** 表示用ラベル。無料開放は2027年3月末まで、2027年4月から通常料金体系。 */
export const RELEASE_CAMPAIGN_LABEL = "Global Launch";

export function isReleaseCampaignActive(): boolean {
  return RELEASE_CAMPAIGN_ACTIVE;
}
