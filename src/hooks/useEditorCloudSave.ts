import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { NavigateFunction } from "react-router-dom";
import { projectApi } from "../api/client";
import { PLAN_CONFIRM_PATH } from "../lib/commercialDisclosure";
import { clearEditorDraft } from "../lib/editorDraftStorage";
import {
  flushOfflineProjectOutbox,
  OFFLINE_PROJECT_UPLOADED_EVENT,
  parkProjectOnThisComputer,
  type OfflineProjectUploadedDetail,
} from "../lib/flushOfflineProjectOutbox";
import {
  listOfflineProjectSaves,
  removeOfflineProjectSave,
} from "../lib/offlineProjectOutbox";
import { isOfflineFailure } from "../lib/offlineSession";
import { normalizeProject } from "../lib/normalizeProject";
import type { ChoreographyProjectJson } from "../types/choreography";
import type { Me } from "../types/authMe";
import { useI18n } from "../i18n/I18nContext";
import { showAppToast } from "../store/appToastStore";
import { yieldToMain } from "../lib/yieldToMain";
import {
  isServerNewerThanKnown,
  projectJsonDiffers,
} from "../lib/projectConflict";

export type CloudSaveConflict = {
  kind: "save-stale";
  serverUpdatedAt: string;
  serverJson: ChoreographyProjectJson;
  serverName: string;
};

export type UseEditorCloudSaveOptions = {
  me: Me | null;
  projectName: string;
  serverId: number | null;
  knownServerUpdatedAt: string | null;
  setKnownServerUpdatedAt: (iso: string | null) => void;
  projectSaveRef: MutableRefObject<ChoreographyProjectJson | null>;
  setProjectName: (name: string) => void;
  setServerId: (id: number | null) => void;
  setServerShareToken: (token: string | null) => void;
  setSaving: (saving: boolean) => void;
  navigate: NavigateFunction;
  /** クラウド保存直前: ローカル音源を Supabase MP3 へ上げて JSON を更新 */
  prepareProjectForCloudSave?: () => Promise<ChoreographyProjectJson | null>;
  onSaveConflict?: (conflict: CloudSaveConflict) => void;
};

export function useEditorCloudSave({
  me,
  projectName,
  serverId,
  knownServerUpdatedAt,
  setKnownServerUpdatedAt,
  projectSaveRef,
  setProjectName,
  setServerId,
  setServerShareToken,
  setSaving,
  navigate,
  prepareProjectForCloudSave,
  onSaveConflict,
}: UseEditorCloudSaveOptions) {
  const { t } = useI18n();
  const [cloudSaveDialogOpen, setCloudSaveDialogOpen] = useState(false);
  const [savedOnDevice, setSavedOnDevice] = useState(false);
  /** 自動保存と手動保存の競合で古い known を掴まないよう ref で常に最新を見る */
  const knownServerUpdatedAtRef = useRef(knownServerUpdatedAt);
  knownServerUpdatedAtRef.current = knownServerUpdatedAt;

  /**
   * いまの編集内容をクラウドに upsert。
   * 既存作品は保存前に updated_at を照合し、新しければ上書きせず conflict を返す。
   * `quietConflict`: 自動保存用。ダイアログを出さず conflict だけ返す。
   */
  const syncProjectToCloud = useCallback(
    async (opts?: {
      force?: boolean;
      quietConflict?: boolean;
    }): Promise<{
      id: number;
      share_token?: string | null;
      conflict?: CloudSaveConflict;
      /** クラウドへ届かなかったので、このパソコンに残してある */
      pendingCloud?: boolean;
    }> => {
      if (!me) {
        throw new Error(t("editor.cloudSave.errLoginRequired"));
      }
      let live = projectSaveRef.current;
      if (!live) {
        throw new Error(t("editor.cloudSave.errNoProject"));
      }
      const offlineNow =
        typeof navigator !== "undefined" && navigator.onLine === false;
      if (prepareProjectForCloudSave && !offlineNow && !(serverId != null && serverId < 0)) {
        try {
          const prepared = await prepareProjectForCloudSave();
          if (prepared) {
            live = prepared;
            projectSaveRef.current = prepared;
          }
        } catch (error) {
          if (!isOfflineFailure(error)) throw error;
        }
      }
      await yieldToMain();
      let json: ChoreographyProjectJson;
      try {
        json = normalizeProject(
          JSON.parse(JSON.stringify(live)) as ChoreographyProjectJson
        );
      } catch {
        throw new Error(t("editor.cloudSave.errCopyFailed"));
      }
      await yieldToMain();
      const title =
        json.pieceTitle?.trim() ||
        projectName.trim() ||
        t("editor.untitledProject");
      const body: ChoreographyProjectJson = { ...json, pieceTitle: title };
      const offline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      const park = async (baseUpdatedAt: string | null) => {
        const deviceId = await parkProjectOnThisComputer({
          userId: me.user.id,
          serverId: serverId != null && serverId > 0 ? serverId : serverId,
          name: title,
          json: body,
          baseUpdatedAt,
        });
        setSavedOnDevice(true);
        setProjectName(title);
        if (deviceId !== serverId) {
          setServerId(deviceId);
          navigate(`/editor/${deviceId}`, {
            replace: true,
            state: {
              editorSeed: body,
              editorSeedProjectId: deviceId,
            },
          });
        }
        return { id: deviceId, pendingCloud: true as const };
      };

      if (serverId != null && serverId > 0) {
        if (!opts?.force && !offline) {
          let latest: Awaited<ReturnType<typeof projectApi.get>>;
          try {
            latest = await projectApi.get(serverId);
          } catch (error) {
            if (isOfflineFailure(error)) {
              return park(knownServerUpdatedAtRef.current);
            }
            throw error;
          }
          if (latest.fromDeviceCache) {
            return park(knownServerUpdatedAtRef.current ?? latest.updated_at);
          }
          const known = knownServerUpdatedAtRef.current;

          // 基準未学習: サーバー時刻を覚え、内容が違うときは
          // - 手動保存: 競合ダイアログ
          // - 自動保存: 学習してそのまま上書き（初回自動保存が永遠に止まるのを防ぐ）
          if (!known) {
            setKnownServerUpdatedAt(latest.updated_at);
            knownServerUpdatedAtRef.current = latest.updated_at;
            const serverJson = normalizeProject(latest.json);
            if (projectJsonDiffers(body, serverJson)) {
              if (opts?.quietConflict) {
                // 自動保存はローカル編集を正として続行
              } else {
                const conflict: CloudSaveConflict = {
                  kind: "save-stale",
                  serverUpdatedAt: latest.updated_at,
                  serverJson,
                  serverName: latest.name,
                };
                onSaveConflict?.(conflict);
                return { id: serverId, conflict };
              }
            }
            // 同内容／自動保存の差分 → 下の update へ
          } else if (isServerNewerThanKnown(known, latest.updated_at)) {
            const conflict: CloudSaveConflict = {
              kind: "save-stale",
              serverUpdatedAt: latest.updated_at,
              serverJson: normalizeProject(latest.json),
              serverName: latest.name,
            };
            // 自動保存ではダイアログを出さない（連発して編集を妨げるため）
            if (!opts?.quietConflict) onSaveConflict?.(conflict);
            return { id: serverId, conflict };
          }
        }
        if (offline) return park(knownServerUpdatedAtRef.current);
        try {
          const row = await projectApi.update(serverId, title, body);
          await removeOfflineProjectSave(me.user.id, serverId);
          setSavedOnDevice(false);
          setProjectName(title);
          if (row.share_token) setServerShareToken(row.share_token);
          setKnownServerUpdatedAt(row.updated_at);
          knownServerUpdatedAtRef.current = row.updated_at;
          return { id: serverId, share_token: row.share_token ?? null };
        } catch (error) {
          if (isOfflineFailure(error)) return park(knownServerUpdatedAtRef.current);
          throw error;
        }
      }
      if (offline) return park(knownServerUpdatedAtRef.current);
      if (serverId != null && serverId < 0) {
        await flushOfflineProjectOutbox();
        const still = await listOfflineProjectSaves(me.user.id);
        if (still.some((item) => item.deviceId === serverId)) {
          return { id: serverId, pendingCloud: true };
        }
        return { id: serverId };
      }
      let row: Awaited<ReturnType<typeof projectApi.create>>;
      try {
        row = await projectApi.create(title, body);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "";
        if (isOfflineFailure(e)) return park(null);
        if (msg.includes("free_limit") || msg.includes("無料プラン")) {
          const goUpgrade = window.confirm(
            t("editor.cloudSave.freeLimitConfirm")
          );
          if (goUpgrade) {
            navigate(PLAN_CONFIRM_PATH);
          }
          throw e;
        }
        throw e;
      }
      setSavedOnDevice(false);
      setServerId(row.id);
      if (row.share_token) setServerShareToken(row.share_token);
      setKnownServerUpdatedAt(row.updated_at);
      knownServerUpdatedAtRef.current = row.updated_at;
      navigate(`/editor/${row.id}`, {
        replace: true,
        state: {
          editorSeed: body,
          editorSeedProjectId: row.id,
        },
      });
      return { id: row.id, share_token: row.share_token ?? null };
    },
    [
      me,
      projectName,
      projectSaveRef,
      serverId,
      setKnownServerUpdatedAt,
      setProjectName,
      setServerId,
      setServerShareToken,
      navigate,
      prepareProjectForCloudSave,
      onSaveConflict,
      t,
    ]
  );

  const performCloudSave = useCallback(async () => {
    if (!me) return;
    setCloudSaveDialogOpen(false);
    setSaving(true);
    try {
      // 手動保存・⌘S のみダイアログ可
      const result = await syncProjectToCloud({ quietConflict: false });
      if (result.pendingCloud) {
        showAppToast({
          kind: "info",
          title: t("editor.offlineSavedLocal"),
        });
        return;
      }
      if (result.conflict) return;
    } catch (e) {
      alert(
        e instanceof Error ? e.message : t("editor.cloudSave.errSaveFailed")
      );
    } finally {
      setSaving(false);
    }
  }, [me, syncProjectToCloud, setSaving, t]);

  useEffect(() => {
    if (!me || typeof navigator === "undefined" || navigator.onLine === false) return;
    void flushOfflineProjectOutbox();
  }, [me]);

  useEffect(() => {
    const onUploaded = (event: Event) => {
      const detail = (event as CustomEvent<OfflineProjectUploadedDetail>).detail;
      if (!detail || detail.fromDeviceId !== serverId) return;
      setSavedOnDevice(false);
      setServerId(detail.serverId);
      setKnownServerUpdatedAt(detail.updatedAt);
      knownServerUpdatedAtRef.current = detail.updatedAt;
      if (detail.shareToken) setServerShareToken(detail.shareToken);
      clearEditorDraft(detail.fromDeviceId);
      if (detail.fromDeviceId !== detail.serverId) {
        navigate(`/editor/${detail.serverId}`, { replace: true });
      }
    };
    window.addEventListener(OFFLINE_PROJECT_UPLOADED_EVENT, onUploaded);
    return () => window.removeEventListener(OFFLINE_PROJECT_UPLOADED_EVENT, onUploaded);
  }, [navigate, serverId, setKnownServerUpdatedAt, setServerId, setServerShareToken]);

  return {
    cloudSaveDialogOpen,
    setCloudSaveDialogOpen,
    savedOnDevice,
    syncProjectToCloud,
    performCloudSave,
  };
}
