import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ChoreoCoreLogo } from "../components/ChoreoGridLogo";
import { ProjectConflictDialog } from "../components/ProjectConflictDialog";
import { clearEditorDraft } from "../lib/editorDraftStorage";
import { redirectToLoginForSave } from "../lib/redirectToLoginForSave";
import { consumeSaveIntentAfterLogin } from "../lib/postLoginRedirect";
import { StageBoard, type FloorTextPlaceSession } from "../components/StageBoard";
import {
  isDancerCountOverFreeLimit,
  isNextCueOverFreeLimit,
} from "../lib/proFeatureLimits";
import { DancerPathEditor } from "../components/DancerPathEditor";
import { StageDimensionFields } from "../components/StageDimensionFields";
import {
  formatMeterCmLabel,
  mmFromMeterAndCm,
  mmToMeterCm,
  STAGE_MAIN_FLOOR_MM_MAX,
} from "../lib/stageDimensions";
const Stage3DView = lazy(() =>
  import("../components/Stage3DView").then((m) => ({ default: m.Stage3DView }))
);
import { TimelinePanel } from "../components/TimelinePanel";
import { TimelineAudioChrome } from "../components/TimelineAudioChrome";
import {
  pauseAndSeekPlaybackToSec,
  seekPlaybackClampedAndSyncStore,
} from "../lib/playbackTransport";
import { playbackEngine } from "../core/playbackEngine";
import { computeViewerCueNavState } from "../lib/viewerCueNavigation";
import { resolveCueSelectionAfterListChange } from "../lib/cueSelectionAfterDelete";
import type { ViewerChromeInsets } from "../components/ChoreoViewerControlBars";
import { usePlaybackUiStore } from "../store/usePlaybackUiStore";
import { useStageLightsViewStore } from "../store/stageLightsViewStore";
import {
  clampViewerMarkerScale,
  clampViewerNameScale,
} from "../lib/viewerMarkerDisplay";
import { useViewerChromeStore } from "../store/viewerChromeStore";
import {
  resolveViewerAudienceEdge,
  type ViewerAudiencePerspective,
} from "../lib/viewerAudiencePerspective";
import { useEditorPlaybackSync } from "../hooks/useEditorPlaybackSync";
import { useEditorKeyboardShortcuts } from "../hooks/useEditorKeyboardShortcuts";
import { useEditorAudioSession } from "../hooks/useEditorAudioSession";
import { useSectionAutoKeyframes } from "../hooks/useSectionAutoKeyframes";
import { useSectionFormationPatterns } from "../hooks/useSectionFormationPatterns";
import { ApplyAiSectionKeyframesDialog } from "../components/ApplyAiSectionKeyframesDialog";
import { ApplySectionFormationPatternsDialog } from "../components/ApplySectionFormationPatternsDialog";
import { useMusicSectionOverlayStore } from "../store/musicSectionOverlayStore";
import { useTimelineMediaHandle } from "../hooks/useTimelineMediaHandle";
import { RosterTimelineStrip } from "../components/RosterTimelineStrip";
import {
  createEmptyProject,
  DEFAULT_DANCER_MARKER_DIAMETER_PX,
  tryMigrateFromLocalStorage,
} from "../lib/projectDefaults";
import { abortTimelineWavePointerGestures } from "../lib/abortTimelineWavePointerGestures";
import { abortStageBoardPointerGestures } from "../lib/stageBoardGestureAbort";
import { preloadFFmpegWasm } from "../lib/ffmpegWasm";
import { normalizeProject } from "../lib/normalizeProject";
import { projectNeedsInitialName, isUntitledProjectName } from "../lib/projectNeedsInitialName";
import { NewProjectNameDialog } from "../components/NewProjectNameDialog";
import { modDancerColorIndex, DANCER_COLOR_PALETTE_HEX } from "../lib/dancerColorPalette";
import {
  sortCuesByStart,
  MIN_CUE_DURATION_SEC,
  DEFAULT_CUE_SPAN_WITH_AUDIO_SEC,
  splitSharedCueFormations,
} from "../core/timelineController";
import {
  dancersForLayoutPreset,
  transferDancerIdentitiesByOrder,
  type LayoutPresetId,
} from "../lib/formationLayouts";
import { dancersAtTime } from "../core/stageEngine";
import { floorMarkupAtTime, setPiecesAtTime } from "../lib/interpolateSetPieces";
import { FormationBoxManagerDialog } from "../components/FormationBoxManagerDialog";
import { workFormationSnapshotsFromProject } from "../lib/formationBox";
import {
  listStagePresets,
  saveStagePreset,
  type StagePresetItem,
} from "../lib/stagePresets";
import { pickSpotForAppendedDancer } from "../lib/dancerAppendPlacement";
import {
  buildCrewFromRows,
  ROSTER_NAME_IMPORT_MODE_OPTIONS,
  type RosterNameImportMode,
} from "../lib/crewCsvImport";
import { appendCrewAndPlaceOnStage } from "../lib/rosterPlaceOnStage";
import { showAppToast } from "../store/appToastStore";
import {
  ROSTER_FILE_ACCEPT,
  labelForKind,
  parseRosterFile,
  type RosterFileKind,
} from "../lib/rosterFileImport";
import type {
  ChoreographyProjectJson,
  Cue,
  DancerSpot,
  Formation,
  RosterStripSortMode,
  SetPieceKind,
  StageFloorMarkup,
} from "../types/choreography";
import {
  type SetPiecePickerSubmit,
} from "../components/SetPiecePickerModal";
import { ChoreoCoreToolbar } from "../components/ChoreoCoreToolbar";
import { NeonIconPanel } from "../components/NeonIconPanel";
import { AiSuggestDialog } from "../components/AiSuggestDialog";
import {
  EditorStageWorkbench,
  WorkbenchCuePager,
  type EditorStageWorkbenchProps,
} from "../components/EditorStageWorkbench";
import { StageShapePicker } from "../components/StageShapePicker";
import { EditorSideSheet } from "../components/EditorSideSheet";
import { ExportDialog } from "../components/ExportDialog";
import { FlowLibraryDialog } from "../components/FlowLibraryDialog";
import { AddCueWithFormationDialog } from "../components/AddCueWithFormationDialog";
import { ParsePositionFromPhotoDialog } from "../components/ParsePositionFromPhotoDialog";
import { FormationPresetPickerSheet } from "../components/FormationPresetPickerSheet";
import { ProUpgradeProvider, useProUpgrade } from "../components/ProUpgradeProvider";
import { isSupabaseBackend } from "../lib/supabaseClient";
import { projectApi } from "../api/client";
import { useSupabaseProjectRealtime } from "../hooks/useSupabaseProjectRealtime";
import { EditorRealtimePeersBadge } from "../components/EditorRealtimePeersBadge";
import { isCollabFeatureAvailable } from "../lib/collabAvailability";
import { projectShareLinks } from "../lib/shareProjectLinks";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { btnAccent, btnSecondary, inputField } from "../components/stageButtonStyles";
import { panelCard, shell } from "../theme/choreoShell";
import { useYjsCollaboration } from "../hooks/useYjsCollaboration";
import { stripFormationStageSnapshots } from "../lib/savedSpotStageSnapshot";
import { getViewRosterEntries } from "../lib/viewRoster";
import { collectViewerStageMemoTexts } from "../lib/viewerStageMemo";
import {
  persistViewerStudentPick,
  resolveAutoStudentPick,
  toggleStudentPickMode,
  type MemberStudentPick,
} from "../lib/shareViewStudentPick";
import { useShareViewAudioLoadStore } from "../store/shareViewAudioLoadStore";
import { ensureProjectAudioOnSupabase } from "../lib/ensureProjectAudioOnSupabase";
import { reportWaveLoadProgress } from "../lib/waveLoadProgress";
import { persistUsablePeaksForSupabasePath } from "../lib/wavePeaksSession";
import { setPersistedSupabaseAudio } from "../lib/timelineAudioBlobPersist";
import { isCustomStageShapeActive } from "../lib/stageShapePaths";
import {
  ChoreoStudentViewGate,
  type StudentPick,
} from "../components/ChoreoStudentViewGate";
import { formatMmSsFloor } from "../lib/timeFormat";
import {
  EDITOR_GRID_GAP_PX,
  EDITOR_MOBILE_STACK_MAX_PX,
  EDITOR_PLAYBACK_LAYOUT_SHIFT_UP,
  EDITOR_SHELL_TOP_WAVE_BASE_PX,
  EDITOR_SHELL_TOP_WAVE_ROSTER_ROW_PX,
  HISTORY_CAP,
  RIGHT_RAIL_FR_DEFAULT,
  RIGHT_TOOLS_RAIL_MAX_PX,
  RIGHT_TOOLS_RAIL_MIN_PX,
  STAGE_COL_FR_DEFAULT,
  STAGE_COL_MIN_PX,
  STAGE_RESIZER_PX,
  TIMELINE_FULL_COL_MIN_PX,
  TOP_DOCK_HEIGHT_PX,
  TOP_DOCK_HEIGHT_WIDE_PX,
  TOP_DOCK_ROW_MAX_PX,
  TOP_DOCK_ROW_MIN_PX,
  TOP_DOCK_ROW_MIN_WIDE_PX,
} from "./editor/editorConstants";
import {
  clampTopDockRowPx,
  persistEditorLayout,
  readStoredEditorLayout,
} from "./editor/editorLayoutStorage";
import { readMaxStageWidthPx, round2Pct, studentPickToStageFocus } from "./editor/editorStageLayout";
import { useEditorViewport, resolveWideEditorLayout, subscribeWideEditorLayout } from "./editor/editorViewport";
import { EditorPageLayout } from "./editor/EditorPageLayout";
import type { EditorLayoutProps } from "./editor/editorLayoutProps";
import {
  clampGuideIntervalToWidth,
  emptyStageAreaSettingsDraft,
  parseGridMeterCmDraftToMm,
  parseMeterCmDraftToMm,
  projectToStageAreaDraft,
  sleeveDraftToCurtain,
  sleeveToDraft,
  type StageAreaSettingsDraft,
} from "./editor/stageAreaSettingsDraft";
import { sleeveCurtainsToDepthsMm } from "../lib/stageSleeveCurtains";
import type { StageCenterMark, StageLightFixture, StageSleeveCurtain } from "../types/choreography";
import { useEditorProjectLoader } from "../hooks/useEditorProjectLoader";
import { useEditorHistory } from "../hooks/useEditorHistory";
import { useEditorCloudSave } from "../hooks/useEditorCloudSave";
import { useEditorAutoSave } from "../hooks/useEditorAutoSave";


const DEFAULT_ROSTER_CONFIRM_PRESET: LayoutPresetId = "rows_3";

export function EditorPage({
  choreoPublicView = false,
}: {
  choreoPublicView?: boolean;
} = {}) {
  return (
    <ProUpgradeProvider>
      <EditorPageContent choreoPublicView={choreoPublicView} />
    </ProUpgradeProvider>
  );
}

function EditorPageContent({
  choreoPublicView = false,
}: {
  choreoPublicView?: boolean;
}) {
  const { projectId, shareToken: shareTokenParam } = useParams<{
    projectId?: string;
    shareToken?: string;
  }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { editorMobileStackBreakpoint, editorMobileLandscape } = useEditorViewport();
  const { me, ready: authReady } = useAuth();
  const { requestProUpgrade } = useProUpgrade();
  const { t } = useI18n();
  const collabRequested = searchParams.get("collab") === "1" && !choreoPublicView;
  const collabParam = collabRequested && isCollabFeatureAvailable();
  // クラウド版は保存済み作品が常にリアルタイム同期されるので、旧 ?collab=1 リンクは通常編集で開く
  const collabUnavailableNotice =
    collabRequested && !isCollabFeatureAvailable() && !isSupabaseBackend();
  const onHistoryResetRef = useRef<() => void>(() => {});
  const onHistoryReset = useCallback(() => {
    onHistoryResetRef.current();
  }, []);
  const loader = useEditorProjectLoader({
    projectId,
    shareTokenParam,
    choreoPublicView,
    collabParam,
    me,
    authReady,
    location,
    navigate,
    onHistoryReset,
  });
  const {
    plainProject,
    setPlainProject,
    projectName,
    setProjectName,
    serverId,
    setServerId,
    serverShareToken,
    setServerShareToken,
    knownServerUpdatedAt,
    setKnownServerUpdatedAt,
    pendingLoadConflict,
    resolveLoadConflictKeepLocal,
    resolveLoadConflictTakeServer,
    loadError,
    openedFromDeviceCache,
    saving,
    setSaving,
    skipNextProjectFetchRef,
    projectSaveRef,
  } = loader;
  const currentTime = usePlaybackUiStore((s) => s.currentTimeSec);
  const isPlaying = usePlaybackUiStore((s) => s.isPlaying);
  const setIsPlaying = usePlaybackUiStore((s) => s.setIsPlaying);
  const duration = usePlaybackUiStore((s) => s.durationSec);
  /** 編集画面は常に2D。客席側／舞台裏側は表示方向だけを切り替える。 */
  const [stageView, setStageView] = useState<"2d" | "3d">("2d");
  const [editorAudiencePerspective, setEditorAudiencePerspective] =
    useState<ViewerAudiencePerspective>("stage");
  const [stagePreviewDancers, setStagePreviewDancers] = useState<DancerSpot[] | null>(
    null
  );
  /** 個人別軌道エディタを開くキューID */
  const [pathEditorCueId, setPathEditorCueId] = useState<string | null>(null);
  /** ChoreoCore: 編集対象のキュー（ステージ・プリセット・インスペクタの書き込み先） */
  const [selectedCueIds, setSelectedCueIds] = useState<string[]>([]);
  const selectedCueId =
    selectedCueIds.length === 0
      ? null
      : selectedCueIds[selectedCueIds.length - 1]!;
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [flowLibraryOpen, setFlowLibraryOpen] = useState(false);
  /** 立ち位置保存ボタンから開く管理ダイアログ */
  const [formationBoxManagerOpen, setFormationBoxManagerOpen] = useState(false);
  /** キュー追加 ＋ 形選択 ＋ 形の箱保存を 1 画面に統合したダイアログ */
  const [addCueDialogOpen, _setAddCueDialogOpen] = useState(false);
  const [photoParseOpen, setPhotoParseOpen] = useState(false);
  /** ステージ左上 Change から開く立ち位置雛形ピッカー */
  const [formationPresetPickerOpen, setFormationPresetPickerOpen] = useState(false);
  const setAddCueDialogOpen = (v: boolean | ((prev: boolean) => boolean)) => {
    if (v === true || (typeof v === "function" && v(false) === true)) {
      console.trace("[DEBUG] setAddCueDialogOpen(true) called from:");
    }
    _setAddCueDialogOpen(v);
  };
  /**
   * 右ペイン（タイムライン／右ツール列）を畳んでステージを最大化するトグル。
   * 畳んでもステージ上にグリッド用ツールバーが出るほか、ステージ上部のページャーから
   * キュー切替は引き続き可能。狭いビューポート（!wideEditorLayout）では無効。
   */
  const [rightPaneCollapsed, setRightPaneCollapsed] = useState(true);
  /** スマホ縦積み: 波形・再生ブロックの表示（TimelinePanel はマウントしたまま） */
  const [mobileEditorWaveExpanded, setMobileEditorWaveExpanded] = useState(true);
  /** スマホ縦積み: 右下の操作列（ツールバー・ワークベンチ等）の表示。モバイルではステージを広く使うため初期は折りたたむ */
  const [mobileEditorToolsExpanded, setMobileEditorToolsExpanded] = useState(false);
  useEffect(() => {
    if (!editorMobileStackBreakpoint) {
      // デスクトップに戻ったら両方展開
      setMobileEditorWaveExpanded(true);
      setMobileEditorToolsExpanded(true);
    } else {
      // モバイルに切り替わったら操作パネルを折りたたむ
      setMobileEditorToolsExpanded(false);
    }
  }, [editorMobileStackBreakpoint]);

  // 横向きになったら波形エリアも折りたたんでステージ高さを確保
  useEffect(() => {
    if (editorMobileLandscape) {
      abortTimelineWavePointerGestures();
      setMobileEditorWaveExpanded(false);
    }
  }, [editorMobileLandscape]);

  useEffect(() => {
    if (!mobileEditorWaveExpanded) {
      abortTimelineWavePointerGestures();
    }
  }, [mobileEditorWaveExpanded]);

  useEffect(() => {
    if (rightPaneCollapsed) {
      abortTimelineWavePointerGestures();
    }
  }, [rightPaneCollapsed]);
  const [stageSettingsOpen, setStageSettingsOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  /** ステージ列ヘッダの「設定」：舞台・グリッド・名前・共有・ヒントを集約 */
  const [stageAreaSettingsOpen, setStageAreaSettingsOpen] = useState(false);
  const [stageAreaSettingsDraft, setStageAreaSettingsDraft] =
    useState<StageAreaSettingsDraft>(emptyStageAreaSettingsDraft);
  const stageAreaSettingsDraftRef = useRef(stageAreaSettingsDraft);
  stageAreaSettingsDraftRef.current = stageAreaSettingsDraft;
  const [stageAreaPresetList, setStageAreaPresetList] = useState<StagePresetItem[]>([]);
  const [stageAreaPresetSelectNonce, setStageAreaPresetSelectNonce] = useState(0);
  const prevStageAreaOpenRef = useRef(false);
  /** パネルを開いた瞬間のヘソ。取消でここへ戻す */
  const hesoOpenSnapshotRef = useRef<{
    stageHesoVisible: boolean;
    stageCenterMarks: StageCenterMark[];
  } | null>(null);
  /** 開いた直後の古いドラフトを作品へ書き戻さないための世代 */
  const hesoDraftEpochRef = useRef(0);
  const hesoCommitEpochRef = useRef(0);
  const seenHesoHistoryEpochRef = useRef(0);
  const [shareLinkCopiedFlash, setShareLinkCopiedFlash] = useState(false);
  const shareCopiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 生徒向け /view ルート: メンバー選択後の閲覧 */
  const [choreoStudentPick, setChoreoStudentPick] = useState<StudentPick | null>(null);
  const lastViewerMemberPickRef = useRef<MemberStudentPick | null>(null);
  const [shareLinksOpen, setShareLinksOpen] = useState(false);
  const [choreoMemberSheetOpen, setChoreoMemberSheetOpen] = useState(false);
  /** 編集画面: 生徒用閲覧と同じ「一人強調」をプレビュー */
  const [editorViewerSheetOpen, setEditorViewerSheetOpen] = useState(false);
  const [editorViewerPreviewPick, setEditorViewerPreviewPick] =
    useState<StudentPick | null>(null);
  const [setPiecePickerOpen, setSetPiecePickerOpen] = useState(false);
  /** 変形舞台ピッカー（舞台形状のカスタマイズ） */
  const [stageShapePickerOpen, setStageShapePickerOpen] = useState(false);
  /** ワイド時のみ。null = 既定の fr 比、数値 = ステージ列の幅（px） */
  const [stageColumnPx, setStageColumnPx] = useState<number | null>(() => {
    return readStoredEditorLayout().stageColumnPx;
  });
  const wideEditorLayout = useSyncExternalStore(
    subscribeWideEditorLayout,
    resolveWideEditorLayout,
    () => false
  );
  /** 閲覧: 横向き（または縦幅が低い）で左レール＋ステージ最大化レイアウト */
  const [publicViewTightHeight, setPublicViewTightHeight] = useState(() => {
    if (typeof window === "undefined" || !choreoPublicView) return false;
    return (
      window.matchMedia("(max-height: 520px)").matches ||
      window.matchMedia("(orientation: landscape)").matches ||
      window.innerWidth > window.innerHeight
    );
  });
  /** 閲覧共有: 下バーの高さ（横画面レール位置・ステージ余白用 CSS 変数） */
  const [viewerBarHeightPx, setViewerBarHeightPx] = useState(0);
  const [viewerChromeInsets, setViewerChromeInsets] = useState<ViewerChromeInsets>({
    topPx: 0,
    bottomPx: 0,
    leftPx: 0,
  });
  /** ワイド＋タイムライン表示時: キュー一覧モーダルの開閉（一覧本体はポータルで描画） */
  const [cueListModalOpen, setCueListModalOpen] = useState(false);
  const [aiSuggestOpen, setAiSuggestOpen] = useState(false);
  const [cueListPortalEl, setCueListPortalEl] =
    useState<HTMLDivElement | null>(null);
  /** 上部ドック時の上段（波形・再生）行の高さ（px）。null = 既定の `minmax(160px, min(28vh, 300px))` */
  const [topDockRowPx, setTopDockRowPx] = useState<number | null>(() => {
    return readStoredEditorLayout().topDockRowPx;
  });
  /** ステージのみ全画面（波形・右列・ステージ上の補助行を隠す） */
  const [stageZenFullscreen, setStageZenFullscreen] = useState(false);
  /** `showTopWaveDock` の直前値（早期 return の前でもフック順を一定にするため ref はここで保持） */
  const prevShowTopWaveDockRef = useRef<boolean | undefined>(undefined);
  /** ステージ「名簿取り込み」: ファイル選択後の表示名モード確認 */
  const [rosterImportDraft, setRosterImportDraft] = useState<{
    rows: string[][];
    baseName: string;
    kind: RosterFileKind;
    notice?: string;
  } | null>(null);
  const [rosterImportNameMode, setRosterImportNameMode] =
    useState<RosterNameImportMode>("kanji_full");
  /** 名簿取り込み確認ダイアログ: ファイル以外に手入力で追加するメンバー（各行が 1 名） */
  const [rosterImportExtraNames, setRosterImportExtraNames] = useState<string[]>(
    []
  );
  /** `.editor-three-pane` グリッド root。`readMaxStageWidthPx` とドックリサイズの計測基準 */
  const editorPaneRef = useRef<HTMLDivElement>(null);
  /** 画面テキスト用ポータルの基準（グリッド root）。ref だけだと初回描画後に再レンダーされないため state 併用 */
  const [editorSurfaceEl, setEditorSurfaceEl] = useState<HTMLDivElement | null>(
    null
  );
  const stageSectionRef = useRef<HTMLElement>(null);
  /** ワイド＋上部波形時のグリッド 1 行目（再生・波形ブロック）。高さドラッグの計測用 */
  const topDockSectionRef = useRef<HTMLElement | null>(null);
  /** ステージ床テキスト：ヘッダから入力→プレビュー→完了で設置 */
  const [floorTextPlaceSession, setFloorTextPlaceSession] =
    useState<FloorTextPlaceSession | null>(null);
  /** ステージ床の直接書き込み（テキスト／線）。上部バーと StageBoard で共有 */
  const [floorMarkupTool, setFloorMarkupTool] = useState<
    null | "text" | "line" | "erase"
  >(null);
  /** 落書き線の表示範囲（サイドシート「落書き」タブと StageBoard で共有） */
  const [floorLineScope, setFloorLineScope] = useState<"formation" | "global">(
    "formation"
  );
  /** メンバー表示 SideSheet */
  const [memberRosterSheetOpen, setMemberRosterSheetOpen] = useState(false);
  /** wideEditorLayout 時: テキストパネルを右サイドシートに表示するか */
  const [floorTextSideSheetOpen, setFloorTextSideSheetOpen] = useState(false);
  /** サイドシートを開くときの初期タブ（キューメニュー「照明設定」用） */
  const [floorTextPreferredTab, setFloorTextPreferredTab] = useState<
    "text" | "lights" | "scribble" | null
  >(null);
  /** 動線矢印オーバーレイ表示フラグ */
  const [showMotionArrows, setShowMotionArrows] = useState(false);
  /** テキストパネルのポータルターゲット DOM 要素 */
  const [textPanelPortalEl, setTextPanelPortalEl] = useState<HTMLDivElement | null>(null);

  const splitDragRef = useRef<{
    pointerId: number;
    startX: number;
    startW: number;
  } | null>(null);
  const topDockDragRef = useRef<{
    pointerId: number;
    startY: number;
    startH: number;
  } | null>(null);
  const rightPaneStackRef = useRef<HTMLDivElement>(null);

  const collabActive =
    collabParam &&
    !!me &&
    serverId != null &&
    projectId != null &&
    projectId !== "new";

  const yjsCollab = useYjsCollaboration(serverId, collabActive);

  const projectForHistoryRef = useRef<ChoreographyProjectJson | null>(null);
  const projectPagerRef = useRef<ChoreographyProjectJson | null>(null);

  const history = useEditorHistory({
    collabActive,
    yjsCollab,
    plainProject,
    setPlainProject,
    projectForHistoryRef,
  });
  onHistoryResetRef.current = history.clearHistory;

  const {
    cancelGestureHistory,
    beginGestureHistory,
    endGestureHistory,
    markHistorySkipNextPush,
    setProjectSafe,
    undo,
    redo,
    isUndoDisabled: stageUndoDisabledFromHistory,
    isRedoDisabled: stageRedoDisabledFromHistory,
    historyOverlayEpoch,
  } = history;

  const setPhotoParseOpenWrapped = useCallback(
    (open: boolean) => {
      if (open) {
        abortStageBoardPointerGestures();
        abortTimelineWavePointerGestures();
        cancelGestureHistory();
        setStagePreviewDancers(null);
      }
      setPhotoParseOpen(open);
    },
    [cancelGestureHistory]
  );

  const prepareProjectForCloudSave = useCallback(async () => {
    const live = projectSaveRef.current;
    if (!live || serverId == null || !me) return live;
    const path = await ensureProjectAudioOnSupabase(
      serverId,
      live,
      async () => {
        const url = playbackEngine.getMediaSourceUrl();
        if (!url) return null;
        try {
          const res = await fetch(url);
          if (!res.ok) return null;
          return await res.blob();
        } catch {
          return null;
        }
      },
      (ratio, message) => reportWaveLoadProgress(ratio, message)
    );
    if (!path) return live;
    const next: ChoreographyProjectJson = {
      ...live,
      audioSupabasePath: path,
      audioAssetId: null,
      flowLocalAudioKey: null,
    };
    setProjectSafe(next);
    projectSaveRef.current = next;
    const blobUrl = playbackEngine.getMediaSourceUrl();
    if (blobUrl) {
      setPersistedSupabaseAudio(blobUrl, path);
    }
    await persistUsablePeaksForSupabasePath(path);
    return next;
  }, [me, serverId, setProjectSafe]);

  const [saveConflict, setSaveConflict] = useState<{
    kind: "save-stale";
    serverUpdatedAt: string;
    serverJson: import("../types/choreography").ChoreographyProjectJson;
    serverName: string;
  } | null>(null);

  const {
    cloudSaveDialogOpen,
    setCloudSaveDialogOpen,
    syncProjectToCloud,
    performCloudSave,
    savedOnDevice,
  } = useEditorCloudSave({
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
    onSaveConflict: setSaveConflict,
  });

  const project = collabActive ? yjsCollab.project : plainProject;
  const projectRef = useRef(project);
  projectRef.current = project;
  if (project) {
    projectForHistoryRef.current = project;
    projectPagerRef.current = project;
    projectSaveRef.current = project;
  }


  const awaitingInitialName =
    !choreoPublicView &&
    (projectId === "new" || !projectId) &&
    projectNeedsInitialName(project, projectName);

  useEditorAutoSave({
    enabled:
      !!me &&
      !choreoPublicView &&
      !collabActive &&
      project?.viewMode !== "view" &&
      !awaitingInitialName,
    projectRef,
    projectName,
    serverId,
    syncProjectToCloud,
    setSaving,
    projectChangeSig: project,
  });

  const refetchProjectFromServer = useCallback(() => {
    if (serverId == null) return;
    void projectApi
      .get(serverId)
      .then((row) => {
        setPlainProject(normalizeProject(row.json));
        setKnownServerUpdatedAt(row.updated_at);
      })
      .catch(() => {
        /* 次の変更通知で再試行 */
      });
  }, [serverId, setPlainProject, setKnownServerUpdatedAt]);

  const realtime = useSupabaseProjectRealtime({
    enabled:
      !!me &&
      !choreoPublicView &&
      !collabActive &&
      projectId != null &&
      projectId !== "new",
    serverId,
    displayName: me?.user?.email?.split("@")[0] ?? "",
    project: collabActive ? null : plainProject,
    applyRemoteProject: setPlainProject,
    knownServerUpdatedAt,
    setKnownServerUpdatedAt,
    refetchFromServer: refetchProjectFromServer,
  });


  const editorAudioSession = useEditorAudioSession({
    setProject: setProjectSafe,
    loggedIn: !!me,
    authReady,
    serverProjectId: serverId,
    audioAssetId: project?.audioAssetId ?? null,
    audioSupabasePath: project?.audioSupabasePath,
    flowLocalAudioKey: project?.flowLocalAudioKey ?? null,
    pieceTitle: project?.pieceTitle?.trim() || projectName,
    publicShareView: choreoPublicView,
    persistProjectToCloudAfterAudioImport: me
      ? async (audioPatch) => {
          if (audioPatch && projectSaveRef.current) {
            const merged = { ...projectSaveRef.current, ...audioPatch };
            setProjectSafe(merged);
            projectSaveRef.current = merged;
          }
          return syncProjectToCloud();
        }
      : undefined,
  });
  const resyncViewerPlayback = editorAudioSession.resyncPlayback;
  const reloadViewerAudio = editorAudioSession.reloadRemoteAudio;

  const sectionAutoKeyframes = useSectionAutoKeyframes({
    project,
    setProject: setProjectSafe,
    /** 自動配置はしない。AI提案フロー／手動ボタンからのみ */
    enabled: false,
    publicShareView: choreoPublicView,
  });
  const sectionFormationPatterns = useSectionFormationPatterns({
    project,
    setProject: setProjectSafe,
    enabled: !choreoPublicView,
    publicShareView: choreoPublicView,
  });
  const analysisSectionCount = useMusicSectionOverlayStore(
    (s) => s.analysis?.sections.length ?? 0
  );
  const analysisBpm = useMusicSectionOverlayStore((s) =>
    s.analysis?.bpm && s.analysis.bpm > 0 ? s.analysis.bpm : null
  );

  /** 閲覧共有: 作品データ取得直後から音源を先読み（パート選択を待たない） */
  useEffect(() => {
    if (!choreoPublicView) return;
    const path = project?.audioSupabasePath;
    if (typeof path !== "string" || path.trim().length === 0) return;
    void resyncViewerPlayback({ force: true });
  }, [choreoPublicView, project?.audioSupabasePath, resyncViewerPlayback]);

  /** 閲覧共有: UI 折りたたみ・タブ復帰後も音源を `<audio>` に再接続 */
  useEffect(() => {
    if (!choreoPublicView) return;
    const timer = window.setTimeout(() => {
      void resyncViewerPlayback({ force: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [choreoPublicView, resyncViewerPlayback]);

  const {
    timelineRef,
    getWavePeaksSnapshot,
    restoreWavePeaks,
    getCurrentAudioBlobForFlowLibrary,
    openAudioImport,
  } = useTimelineMediaHandle({
    openAudioImport: editorAudioSession.openAudioImport,
  });

  /** キュー内容・区間・フォーメーション紐付けの変化検知（共同編集で project 参照だけが毎回変わるのを避ける） */
  const cueIdsSig =
    project?.cues
      .map((c) => `${c.id}:${c.tStartSec}:${c.tEndSec}:${c.formationId}`)
      .join("|") ?? "";

  const activeFormationId = project?.activeFormationId ?? null;

  const viewerLocalStorageKey = useMemo(
    () =>
      choreoPublicView && serverId != null
        ? `choreoViewerMemberV1:${serverId}`
        : null,
    [choreoPublicView, serverId]
  );

  const viewerRosterEntries = useMemo(
    () => (project ? getViewRosterEntries(project) : []),
    [project]
  );
  const viewerRosterMemberCount = viewerRosterEntries.length;

  const applyChoreoStudentPick = useCallback(
    (pick: StudentPick) => {
      if (pick.kind === "member") {
        lastViewerMemberPickRef.current = pick;
      }
      setChoreoStudentPick(pick);
      persistViewerStudentPick(viewerLocalStorageKey, pick);
    },
    [viewerLocalStorageKey]
  );

  const onPickViewerAll = useCallback(() => {
    applyChoreoStudentPick({ kind: "all" });
  }, [applyChoreoStudentPick]);

  const onPickViewerIndividual = useCallback(() => {
    if (!choreoStudentPick) return;
    const next = toggleStudentPickMode(
      choreoStudentPick,
      viewerRosterEntries,
      lastViewerMemberPickRef.current
    );
    if (next.kind === "member") {
      applyChoreoStudentPick(next);
    }
  }, [applyChoreoStudentPick, choreoStudentPick, viewerRosterEntries]);

  const shareLinksUrls = useMemo(() => {
    if (serverId == null) return { collab: "", view: "" };
    if (typeof window === "undefined") return { collab: "", view: "" };
    return projectShareLinks(serverId, serverShareToken);
  }, [serverId, serverShareToken]);

  useEffect(() => {
    if (choreoPublicView) {
      setRightPaneCollapsed(true);
    } else {
      useShareViewAudioLoadStore.getState().reset();
    }
  }, [choreoPublicView]);

  /** 閲覧共有: 前回パート・1人名簿は確認画面なしで即ステージへ */
  useLayoutEffect(() => {
    if (!choreoPublicView || !project || choreoStudentPick != null) return;
    const pick = resolveAutoStudentPick(project, viewerLocalStorageKey);
    if (!pick) return;
    applyChoreoStudentPick(pick);
  }, [
    applyChoreoStudentPick,
    choreoPublicView,
    project,
    viewerLocalStorageKey,
    choreoStudentPick,
  ]);

  /**
   * 上部波形ドック時は右列を狭くする（未ロード時は false で右列を広めに確保）。
   * ワイドでは名簿モードでも常に上部ドックを使う（`showTopWaveDock` と揃え Timeline をアンマウントしない）。
   */
  const showTopWaveDockForGrid = !!project && !stageZenFullscreen;
  /** 上部波形＋ステージ＋右列の「枠だけ固定」レイアウト（拡大モードではオフ） */
  const editorFixedWaveDockLayout =
    showTopWaveDockForGrid && !stageZenFullscreen;
  /** 右列の最小幅ぶんをステージ上限から控除（固定シェルでも分割ドラッグ可能にしたためレール最小を使う） */
  const minRightColForStageSplitPx = editorFixedWaveDockLayout
    ? RIGHT_TOOLS_RAIL_MIN_PX
    : showTopWaveDockForGrid
      ? RIGHT_TOOLS_RAIL_MAX_PX
      : TIMELINE_FULL_COL_MIN_PX;

  /** 名簿モード終了などで上部ドックが復帰したとき、手動リサイズ幅を捨てて波形エリアの高さを既定に戻す */
  useEffect(() => {
    if (prevShowTopWaveDockRef.current === false && showTopWaveDockForGrid) {
      setTopDockRowPx(null);
    }
    prevShowTopWaveDockRef.current = showTopWaveDockForGrid;
  }, [showTopWaveDockForGrid]);

  /** FFmpeg.wasm は音源取り込みボタン押下時のみロードする */

  useEffect(() => {
    if (!choreoPublicView) {
      useViewerChromeStore.getState().reset();
      return;
    }
    if (publicViewTightHeight) {
      useViewerChromeStore.getState().applyLandscapeDefaults();
    } else {
      useViewerChromeStore.getState().applyPortraitDefaults();
    }
  }, [choreoPublicView, publicViewTightHeight]);

  const audiencePerspective = useViewerChromeStore((s) => s.audiencePerspective);

  const viewerAudienceEdge = useMemo(() => {
    if (!project || !choreoPublicView) return undefined;
    return resolveViewerAudienceEdge(
      project.audienceEdge ?? "bottom",
      audiencePerspective
    );
  }, [project, choreoPublicView, audiencePerspective]);

  const editorAudienceEdge = useMemo(() => {
    if (!project || choreoPublicView) return undefined;
    return resolveViewerAudienceEdge(
      project.audienceEdge ?? "bottom",
      editorAudiencePerspective
    );
  }, [project, choreoPublicView, editorAudiencePerspective]);

  useEffect(() => {
    if (!choreoPublicView || !viewerLocalStorageKey) return;
    try {
      const raw = localStorage.getItem(`${viewerLocalStorageKey}:perspective`);
      if (raw === "stage" || raw === "audience") {
        useViewerChromeStore.getState().setAudiencePerspective(raw);
      }
      const sizeRaw = localStorage.getItem(`${viewerLocalStorageKey}:markerSize`);
      if (sizeRaw) {
        const parsed = JSON.parse(sizeRaw) as {
          markerDisplayScale?: number;
          nameLabelScale?: number;
          autoNameFit?: boolean;
        };
        const st = useViewerChromeStore.getState();
        if (typeof parsed.markerDisplayScale === "number") {
          st.setMarkerDisplayScale(
            clampViewerMarkerScale(parsed.markerDisplayScale)
          );
        }
        if (typeof parsed.nameLabelScale === "number") {
          st.setNameLabelScale(clampViewerNameScale(parsed.nameLabelScale));
        }
        if (typeof parsed.autoNameFit === "boolean") {
          st.setAutoNameFit(parsed.autoNameFit);
        }
      }
    } catch {
      /* ignore */
    }
  }, [choreoPublicView, viewerLocalStorageKey]);

  useEffect(() => {
    if (!choreoPublicView || !viewerLocalStorageKey) return;
    try {
      localStorage.setItem(
        `${viewerLocalStorageKey}:perspective`,
        audiencePerspective
      );
    } catch {
      /* ignore */
    }
  }, [choreoPublicView, viewerLocalStorageKey, audiencePerspective]);

  const viewerMarkerDisplayScale = useViewerChromeStore((s) => s.markerDisplayScale);
  const viewerNameLabelScale = useViewerChromeStore((s) => s.nameLabelScale);
  const viewerAutoNameFit = useViewerChromeStore((s) => s.autoNameFit);

  useEffect(() => {
    if (!choreoPublicView || !viewerLocalStorageKey) return;
    try {
      localStorage.setItem(
        `${viewerLocalStorageKey}:markerSize`,
        JSON.stringify({
          markerDisplayScale: viewerMarkerDisplayScale,
          nameLabelScale: viewerNameLabelScale,
          autoNameFit: viewerAutoNameFit,
        })
      );
    } catch {
      /* ignore */
    }
  }, [
    choreoPublicView,
    viewerLocalStorageKey,
    viewerMarkerDisplayScale,
    viewerNameLabelScale,
    viewerAutoNameFit,
  ]);

  useEffect(() => {
    if (typeof window === "undefined" || !choreoPublicView) return;
    const mqH = window.matchMedia("(max-height: 520px)");
    const mqO = window.matchMedia("(orientation: landscape)");
    const read = () =>
      setPublicViewTightHeight(
        mqH.matches || mqO.matches || window.innerWidth > window.innerHeight
      );
    read();
    mqH.addEventListener("change", read);
    mqO.addEventListener("change", read);
    window.addEventListener("resize", read);
    window.addEventListener("orientationchange", read);
    return () => {
      mqH.removeEventListener("change", read);
      mqO.removeEventListener("change", read);
      window.removeEventListener("resize", read);
      window.removeEventListener("orientationchange", read);
    };
  }, [choreoPublicView]);

  useEffect(() => {
    if (!wideEditorLayout) {
      setTopDockRowPx(null);
    }
  }, [wideEditorLayout]);

  useEffect(() => {
    if (!wideEditorLayout) {
      setStageColumnPx(null);
      return;
    }
    const clamp = () => {
      setStageColumnPx((cur) => {
        if (cur == null) return cur;
        const grid = editorPaneRef.current;
        if (!grid) return cur;
        const maxW = readMaxStageWidthPx(grid, minRightColForStageSplitPx);
        const minW = STAGE_COL_MIN_PX;
        if (!Number.isFinite(maxW)) return cur;
        if (maxW < minW) return Math.max(minW, Math.round(maxW));
        return Math.min(maxW, Math.max(minW, cur));
      });
    };
    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [wideEditorLayout, minRightColForStageSplitPx, editorFixedWaveDockLayout]);

  useEffect(() => {
    if (!wideEditorLayout || typeof window === "undefined") return;
    persistEditorLayout({ stageColumnPx, topDockRowPx });
  }, [wideEditorLayout, stageColumnPx, topDockRowPx]);

  useEffect(() => {
    if (!wideEditorLayout && stageZenFullscreen) {
      setStageZenFullscreen(false);
    }
  }, [wideEditorLayout, stageZenFullscreen]);

  const onSplitPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!wideEditorLayout || e.button !== 0) return;
      const grid = editorPaneRef.current;
      const stageSec = stageSectionRef.current;
      if (!grid || !stageSec) return;
      e.preventDefault();
      const startW = stageSec.getBoundingClientRect().width;
      splitDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startW,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [wideEditorLayout]
  );

  const onSplitPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = splitDragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    const grid = editorPaneRef.current;
    if (!grid) return;
    let maxW = readMaxStageWidthPx(grid, minRightColForStageSplitPx);
    const minW = STAGE_COL_MIN_PX;
    if (!Number.isFinite(maxW) || maxW < minW) maxW = minW;
    const next = Math.round(
      Math.min(maxW, Math.max(minW, d.startW + (e.clientX - d.startX)))
    );
    setStageColumnPx(next);
  }, [minRightColForStageSplitPx]);

  const endSplitDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = splitDragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    splitDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  const onSplitLostCapture = useCallback(() => {
    splitDragRef.current = null;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  const onTopDockResizeDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const grid = editorPaneRef.current;
      if (!grid) return;
      e.preventDefault();
      const gridRect = grid.getBoundingClientRect();
      const topSection = topDockSectionRef.current;
      const startH = topDockRowPx != null
        ? topDockRowPx
        : topSection
          ? topSection.getBoundingClientRect().height
          : Math.max(160, gridRect.height * 0.28);
      topDockDragRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startH,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      document.body.style.cursor = "row-resize";
      document.body.style.userSelect = "none";
    },
    []
  );

  const onTopDockResizeMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = topDockDragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const grid = editorPaneRef.current;
      if (!grid) return;
      const gridRect = grid.getBoundingClientRect();
      const minH = wideEditorLayout ? TOP_DOCK_ROW_MIN_WIDE_PX : TOP_DOCK_ROW_MIN_PX;
      const maxH = Math.max(
        minH,
        Math.min(TOP_DOCK_ROW_MAX_PX, gridRect.height - 200)
      );
      const next = clampTopDockRowPx(
        Math.min(maxH, Math.max(minH, d.startH + (e.clientY - d.startY)))
      );
      setTopDockRowPx(next);
    },
    [wideEditorLayout]
  );

  const endTopDockResize = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = topDockDragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      topDockDragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    },
    []
  );

  const onTopDockResizeDoubleClick = useCallback(() => {
    setTopDockRowPx(null);
  }, []);

  const rightPaneTopSectionStyle = useMemo(
    (): CSSProperties => ({
      flex: 1,
      minHeight: 0,
      minWidth: 0,
    }),
    []
  );

  const editorGridColumns = useMemo(() => {
    if (choreoPublicView) {
      if (!wideEditorLayout) return "1fr";
      return "1fr";
    }
    if (!wideEditorLayout) return "1fr";
    if (rightPaneCollapsed) return "1fr";
    // wideEditorLayout: グリッドは1列のみ、NeonIconPanelは外側flexで配置
    if (editorFixedWaveDockLayout) {
      return `minmax(${STAGE_COL_MIN_PX}px, 1fr)`;
    }
    const rightTrackFullTimeline = `minmax(${TIMELINE_FULL_COL_MIN_PX}px, 1fr)`;
    if (stageColumnPx == null) {
      if (showTopWaveDockForGrid) {
        return `minmax(${STAGE_COL_MIN_PX}px, 1fr)`;
      }
      return `minmax(${STAGE_COL_MIN_PX}px, 2fr) ${STAGE_RESIZER_PX}px ${rightTrackFullTimeline}`;
    }
    const rightTrack = showTopWaveDockForGrid
      ? `minmax(${STAGE_COL_MIN_PX}px, 1fr)`
      : rightTrackFullTimeline;
    return rightTrack;
  }, [
    wideEditorLayout,
    rightPaneCollapsed,
    stageColumnPx,
    showTopWaveDockForGrid,
    editorFixedWaveDockLayout,
    choreoPublicView,
  ]);

  const copyEditorShareLink = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      if (shareCopiedTimerRef.current) clearTimeout(shareCopiedTimerRef.current);
      setShareLinkCopiedFlash(true);
      shareCopiedTimerRef.current = setTimeout(() => {
        setShareLinkCopiedFlash(false);
        shareCopiedTimerRef.current = null;
      }, 2200);
    } catch {
      try {
        window.prompt("次の URL をコピーしてください", url);
      } catch {
        /** ignore */
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (shareCopiedTimerRef.current) clearTimeout(shareCopiedTimerRef.current);
    };
  }, []);

  const interpolatedDancers = useMemo(() => {
    // 停止中は補間不要（ステージは active formation を描く）。再生・スクラブ時のみ計算。
    if (!project || project.cues.length === 0) return null;
    if (!isPlaying && !choreoPublicView) {
      // 編集画面の停止中はスキップ。閲覧はシーク操作があり得るため計算する。
      return null;
    }
    return dancersAtTime(
      currentTime,
      project.cues,
      project.formations,
      project.activeFormationId,
      { bpm: analysisBpm }
    );
  }, [project, currentTime, isPlaying, choreoPublicView, analysisBpm]);

  const interpolatedSetPieces = useMemo(() => {
    if (!project || project.cues.length === 0) return null;
    return setPiecesAtTime(
      currentTime,
      project.cues,
      project.formations,
      project.activeFormationId
    );
  }, [project, currentTime]);

  const interpolatedFloorMarkup = useMemo(() => {
    if (!project || project.cues.length === 0) return null;
    return floorMarkupAtTime(
      currentTime,
      project.cues,
      project.formations,
      project.activeFormationId
    );
  }, [project, currentTime]);

  const formationById = useMemo(() => {
    if (!project) return new Map<string, Formation>();
    return new Map(project.formations.map((f) => [f.id, f] as const));
  }, [project]);

  const cueById = useMemo(() => {
    if (!project) return new Map<string, Cue>();
    return new Map(project.cues.map((c) => [c.id, c] as const));
  }, [project]);

  const selectedCue = useMemo(
    () => (selectedCueId ? cueById.get(selectedCueId) ?? null : null),
    [selectedCueId, cueById]
  );

  /** 全キューを時刻順に並べたもの（個人軌道エディタ等で prevCue 取得に使用） */
  const sortedCuesForEditor = useMemo(
    () => (project ? sortCuesByStart(project.cues) : []),
    [project]
  );

  const cuesSortedForStageJump = useMemo(
    () => (project ? sortCuesByStart(project.cues) : []),
    [project, cueIdsSig]
  );

  /** ステージ右上ページャ: 名簿があるとき slot 0 = 名簿、1.. = キュー順 */
  const jumpToPagerSlot = useCallback(
    (slotIdx: number) => {
      const p = projectPagerRef.current;
      if (!p || p.viewMode === "view") return;
      const cuesSorted = sortCuesByStart(p.cues);
      const hasRoster = p.crews.some((c) => c.members.length > 0);
      if (!hasRoster) {
        const cue = cuesSorted[slotIdx];
        if (!cue) return;
        setSelectedCueIds([cue.id]);
        setProjectSafe((prev) => ({
          ...prev,
          activeFormationId: cue.formationId,
        }));
        pauseAndSeekPlaybackToSec({
          tRaw: cue.tStartSec,
          durationSec: usePlaybackUiStore.getState().durationSec,
          trimStartSec: p.trimStartSec,
          trimEndSec: p.trimEndSec,
        });
        return;
      }
      if (slotIdx === 0) {
        setProjectSafe((prev) => ({
          ...prev,
          rosterHidesTimeline: true,
          rosterStripCollapsed: false,
        }));
        return;
      }
      const cue = cuesSorted[slotIdx - 1];
      if (!cue) return;
      setSelectedCueIds([cue.id]);
      setProjectSafe((prev) => ({
        ...prev,
        rosterHidesTimeline: false,
        activeFormationId: cue.formationId,
      }));
      pauseAndSeekPlaybackToSec({
        tRaw: cue.tStartSec,
        durationSec: usePlaybackUiStore.getState().durationSec,
        trimStartSec: p.trimStartSec,
        trimEndSec: p.trimEndSec,
      });
    },
    [setProjectSafe]
  );

  const jumpViewerCueByIndex = useCallback(
    (cueIndex: number) => {
      if (!choreoPublicView) return;
      const p = projectPagerRef.current;
      if (!p) return;
      const cuesSorted = sortCuesByStart(p.cues);
      const cue = cuesSorted[cueIndex];
      if (!cue) return;
      setSelectedCueIds([cue.id]);
      setProjectSafe((prev) => ({
        ...prev,
        activeFormationId: cue.formationId,
        rosterHidesTimeline: false,
      }));
      const durationSec = usePlaybackUiStore.getState().durationSec;
      if (playbackEngine.getMediaSourceUrl()) {
        seekPlaybackClampedAndSyncStore({
          t: cue.tStartSec,
          durationSec,
          trimStartSec: p.trimStartSec ?? 0,
          trimEndSec: p.trimEndSec ?? null,
        });
      } else {
        usePlaybackUiStore.getState().setCurrentTimeSec(cue.tStartSec);
      }
    },
    [choreoPublicView, setProjectSafe]
  );

  const onViewerCuePrev = useCallback(() => {
    const p = projectPagerRef.current;
    if (!p) return;
    const nav = computeViewerCueNavState(p, selectedCueId);
    if (nav.canPrev) jumpViewerCueByIndex(nav.cueIndex - 1);
  }, [jumpViewerCueByIndex, selectedCueId]);

  const onViewerCueNext = useCallback(() => {
    const p = projectPagerRef.current;
    if (!p) return;
    const nav = computeViewerCueNavState(p, selectedCueId);
    if (nav.canNext) jumpViewerCueByIndex(nav.cueIndex + 1);
  }, [jumpViewerCueByIndex, selectedCueId]);

  /** 停止中の ←/→ : 選択キューの前後へ移動してシーク */
  const selectAdjacentCueByKeyboard = useCallback(
    (direction: -1 | 1) => {
      const p = projectPagerRef.current;
      if (!p || p.cues.length === 0) return;
      const nav = computeViewerCueNavState(p, selectedCueId);
      const nextIndex = nav.cueIndex + direction;
      if (nextIndex < 0 || nextIndex >= nav.cueCount) return;
      const cue = nav.cuesSorted[nextIndex];
      if (!cue) return;
      if (choreoPublicView) {
        jumpViewerCueByIndex(nextIndex);
        return;
      }
      setSelectedCueIds([cue.id]);
      setProjectSafe((prev) => ({
        ...prev,
        activeFormationId: cue.formationId,
        rosterHidesTimeline: false,
      }));
      pauseAndSeekPlaybackToSec({
        tRaw: cue.tStartSec,
        durationSec: usePlaybackUiStore.getState().durationSec,
        trimStartSec: p.trimStartSec ?? 0,
        trimEndSec: p.trimEndSec ?? null,
      });
    },
    [choreoPublicView, jumpViewerCueByIndex, selectedCueId, setProjectSafe]
  );

  const getKeyboardSeekContext = useCallback(() => {
    const p = projectRef.current;
    if (!p) return null;
    return {
      durationSec: usePlaybackUiStore.getState().durationSec,
      trimStartSec: p.trimStartSec ?? 0,
      trimEndSec: p.trimEndSec ?? null,
    };
  }, []);

  /** 名簿「決定」直後に最新の jumpToPagerSlot で先頭キューへ飛ばす */
  const jumpToPagerSlotRef = useRef(jumpToPagerSlot);
  jumpToPagerSlotRef.current = jumpToPagerSlot;
  const onRosterConfirmReturnToTimeline = useCallback(() => {
    queueMicrotask(() => {
      jumpToPagerSlotRef.current(1);
    });
  }, []);

  const cueSelectionSnapshotRef = useRef<{
    cues: Cue[];
    selectedIds: string[];
  }>({ cues: [], selectedIds: [] });
  useEffect(() => {
    if (!project) return;
    const prior = cueSelectionSnapshotRef.current;
    setSelectedCueIds((ids) => {
      const next = resolveCueSelectionAfterListChange({
        previousCues: prior.cues,
        previousSelectedIds: prior.selectedIds,
        nextCues: project.cues,
        nextSelectedIds: ids,
      });
      if (next.length === ids.length && next.every((id, i) => id === ids[i])) {
        return ids;
      }
      return next;
    });
  }, [project, cueIdsSig, cueById, cuesSortedForStageJump]);
  useEffect(() => {
    if (!project) return;
    cueSelectionSnapshotRef.current = {
      cues: project.cues,
      selectedIds: selectedCueIds,
    };
  }, [project, selectedCueIds]);

  /** 複数キューが同一フォーメーションを共有している旧データを、編集時に自動分離 */
  const sharedFormationSplitSigRef = useRef<string | null>(null);
  useEffect(() => {
    if (!project || project.cues.length < 2) return;
    const counts = new Map<string, number>();
    for (const c of project.cues) {
      counts.set(c.formationId, (counts.get(c.formationId) ?? 0) + 1);
    }
    const hasShared = [...counts.values()].some((n) => n > 1);
    if (!hasShared) return;
    const next = splitSharedCueFormations(project);
    if (next === project) return;
    const sig = project.cues.map((c) => `${c.id}:${c.formationId}`).join("|");
    if (sharedFormationSplitSigRef.current === sig) return;
    sharedFormationSplitSigRef.current = sig;
    markHistorySkipNextPush();
    setProjectSafe(next);
  }, [project, cueIdsSig, setProjectSafe, markHistorySkipNextPush]);

  /** キュー選択と activeFormationId を同期（舞台スナップショット・表示のずれ防止） */
  useEffect(() => {
    if (!project || !selectedCueId) return;
    const cue = cueById.get(selectedCueId);
    if (!cue || project.activeFormationId === cue.formationId) return;
    markHistorySkipNextPush();
    setProjectSafe({ ...project, activeFormationId: cue.formationId });
  }, [project, selectedCueId, cueById, setProjectSafe, markHistorySkipNextPush]);

  const playbackActiveCueFollowRef = useRef<((cueId: string) => void) | null>(
    null
  );
  playbackActiveCueFollowRef.current = (cueId) => {
    setSelectedCueIds((ids) =>
      ids.length === 1 && ids[0] === cueId ? ids : [cueId]
    );
  };

  /** 再生中のみ補間表示 */
  const playbackDancersForStage = !isPlaying ? null : interpolatedDancers;

  const playbackSetPiecesForStage = !isPlaying ? null : interpolatedSetPieces;

  const playbackFloorMarkupForStage = !isPlaying ? null : interpolatedFloorMarkup;

  const browseFormationDancers = useMemo(() => {
    if (!project || isPlaying) return null;
    if (stagePreviewDancers && stagePreviewDancers.length > 0) return null;
    if (selectedCue) {
      const f = formationById.get(selectedCue.formationId);
      return f?.dancers ?? null;
    }
    if (project.cues.length > 0) {
      return dancersAtTime(
        currentTime,
        project.cues,
        project.formations,
        project.activeFormationId,
        { bpm: analysisBpm }
      );
    }
    const f = formationById.get(project.activeFormationId);
    return f?.dancers ?? null;
  }, [project, isPlaying, stagePreviewDancers, selectedCue, currentTime, formationById, analysisBpm]);

  const browseSetPieces = useMemo(() => {
    if (!project || isPlaying) return null;
    if (stagePreviewDancers && stagePreviewDancers.length > 0) return null;
    if (selectedCue) {
      const f = formationById.get(selectedCue.formationId);
      return f?.setPieces ?? null;
    }
    if (project.cues.length > 0) {
      return setPiecesAtTime(
        currentTime,
        project.cues,
        project.formations,
        project.activeFormationId
      );
    }
    const f = formationById.get(project.activeFormationId);
    return f?.setPieces ?? null;
  }, [project, isPlaying, stagePreviewDancers, selectedCue, currentTime, formationById]);

  const browseFloorMarkup = useMemo(() => {
    if (!project || isPlaying) return null;
    if (stagePreviewDancers && stagePreviewDancers.length > 0) return null;
    if (selectedCue) {
      const f = formationById.get(selectedCue.formationId);
      return f?.floorMarkup ?? null;
    }
    if (project.cues.length > 0) {
      return floorMarkupAtTime(
        currentTime,
        project.cues,
        project.formations,
        project.activeFormationId
      );
    }
    const f = formationById.get(project.activeFormationId);
    return f?.floorMarkup ?? null;
  }, [project, isPlaying, stagePreviewDancers, selectedCue, currentTime, formationById]);

  const viewerStageMemoTexts = useMemo(() => {
    if (!project || !choreoPublicView) return [];
    const formationMarkup = isPlaying
      ? playbackFloorMarkupForStage
      : browseFloorMarkup;
    return collectViewerStageMemoTexts(
      project.globalFloorMarkup,
      formationMarkup
    );
  }, [
    browseFloorMarkup,
    choreoPublicView,
    isPlaying,
    playbackFloorMarkupForStage,
    project,
  ]);

  const { playbackAudioElement } = useEditorPlaybackSync({
    projectRef,
    setProjectSafe,
    projectId,
    shareToken: shareTokenParam,
    choreoPublicView,
    wideEditorLayout,
    stageZenFullscreen,
    playbackRateSig: project?.playbackRate,
    onPlaybackActiveCueChangeRef: playbackActiveCueFollowRef,
  });

  const onUpdateGlobalFloorMarkup = useCallback(
    (updater: (prev: StageFloorMarkup[]) => StageFloorMarkup[]) => {
      setProjectSafe((p) => ({
        ...p,
        globalFloorMarkup: updater(p.globalFloorMarkup ?? []),
      }));
    },
    [setProjectSafe]
  );

  const applyStageAreaSettingsDraft = useCallback(() => {
    if (!project || project.viewMode === "view") return;
    const d = stageAreaSettingsDraftRef.current;
    const w = parseMeterCmDraftToMm(d.width);
    const depthMm = parseMeterCmDraftToMm(d.depth);
    const s = parseMeterCmDraftToMm(d.side);
    const b = parseMeterCmDraftToMm(d.back);
    const gRaw = parseMeterCmDraftToMm(d.guide);
    const g = clampGuideIntervalToWidth(w, gRaw);
    const hasMain = w != null && depthMm != null;
    const gw = hasMain ? parseGridMeterCmDraftToMm(d.gridWidth) : 10;
    const gd = hasMain ? parseGridMeterCmDraftToMm(d.gridDepth) : 10;
    const curtains = d.stageSleeves.map(sleeveDraftToCurtain);
    setProjectSafe((p) =>
      stripFormationStageSnapshots({
        ...p,
        audienceEdge: d.audienceEdge,
        stageWidthMm: w,
        stageDepthMm: depthMm,
        sideStageMm: s,
        backStageMm: b,
        centerFieldGuideIntervalMm: g,
        /** 縦線・横線はガイド表示のみ。立ち位置吸着はしない */
        snapGrid: false,
        gridStep: d.gridStep,
        stageGridLinesVerticalEnabled: d.stageGridLinesVerticalEnabled,
        stageGridLinesHorizontalEnabled: d.stageGridLinesHorizontalEnabled,
        stageGridLinesEnabled:
          d.stageGridLinesVerticalEnabled || d.stageGridLinesHorizontalEnabled,
        stageGridSpacingWidthMm: gw,
        stageGridLineSpacingMm: gw,
        stageGridSpacingDepthMm: gd,
        dancerLabelPosition: d.dancerLabelPosition,
        stageHesoVisible: d.stageHesoVisible,
        stageCenterMarks: d.stageCenterMarks,
        stageFrontGridLinesMm: [],
        stageSleeveCurtains: curtains,
        stageSleeveCurtainDepthsMm: sleeveCurtainsToDepthsMm(curtains),
      })
    );
  }, [project, setProjectSafe]);

  const stageAreaDraftHasMainFloor = useMemo(() => {
    const w = parseMeterCmDraftToMm(stageAreaSettingsDraft.width);
    const d = parseMeterCmDraftToMm(stageAreaSettingsDraft.depth);
    return w != null && w > 0 && d != null && d > 0;
  }, [stageAreaSettingsDraft.width, stageAreaSettingsDraft.depth]);

  /** 舞台設定を開いたときに現在のプロジェクト値をドラフトへ反映 */
  useEffect(() => {
    if (!project) {
      prevStageAreaOpenRef.current = false;
      return;
    }
    if (stageAreaSettingsOpen && !prevStageAreaOpenRef.current) {
      hesoDraftEpochRef.current += 1;
      hesoOpenSnapshotRef.current = {
        stageHesoVisible: project.stageHesoVisible === true,
        stageCenterMarks: (project.stageCenterMarks ?? []).map((m) => ({
          ...m,
        })),
      };
      setStageAreaSettingsDraft(projectToStageAreaDraft(project));
      setStageAreaPresetList(listStagePresets());
      setStageAreaPresetSelectNonce((n) => n + 1);
    }
    prevStageAreaOpenRef.current = stageAreaSettingsOpen;
  }, [stageAreaSettingsOpen, project]);

  /**
   * 調整中のヘソを作品へ書き、戻る／やり直しでドラフト側の印も追従させる。
   * ドラッグはジェスチャ 1 手。パネル内の変更は 1 操作ずつ履歴に積む。
   */
  useEffect(() => {
    if (!stageAreaSettingsOpen || !project || project.viewMode === "view") {
      seenHesoHistoryEpochRef.current = historyOverlayEpoch;
      return;
    }
    if (hesoCommitEpochRef.current !== hesoDraftEpochRef.current) {
      hesoCommitEpochRef.current = hesoDraftEpochRef.current;
      seenHesoHistoryEpochRef.current = historyOverlayEpoch;
      return;
    }
    if (seenHesoHistoryEpochRef.current !== historyOverlayEpoch) {
      seenHesoHistoryEpochRef.current = historyOverlayEpoch;
      const visible = project.stageHesoVisible === true;
      const marks = (project.stageCenterMarks ?? []).map((m) => ({ ...m }));
      setStageAreaSettingsDraft((d) => ({
        ...d,
        stageHesoVisible: visible,
        stageCenterMarks: marks,
      }));
      return;
    }
    const visible = stageAreaSettingsDraft.stageHesoVisible;
    const marks = stageAreaSettingsDraft.stageCenterMarks;
    const projectVisible = project.stageHesoVisible === true;
    const projectMarks = project.stageCenterMarks ?? [];
    if (
      projectVisible === visible &&
      JSON.stringify(projectMarks) === JSON.stringify(marks)
    ) {
      return;
    }
    setProjectSafe((p) => ({
      ...p,
      stageHesoVisible: visible,
      stageCenterMarks: marks,
    }));
  }, [
    stageAreaSettingsOpen,
    project,
    historyOverlayEpoch,
    stageAreaSettingsDraft.stageHesoVisible,
    stageAreaSettingsDraft.stageCenterMarks,
    setProjectSafe,
  ]);

  /**
   * 舞台設定表示中はドラフト（寸法・グリッド等）を StageBoard に反映し、
   * 決定前でもステージ上でプレビューできるようにする。
   */
  const projectForStageBoard = useMemo((): ChoreographyProjectJson | null => {
    if (!project) return null;
    if (!stageAreaSettingsOpen) return project;
    const d = stageAreaSettingsDraft;
    const w = parseMeterCmDraftToMm(d.width);
    const depthMm = parseMeterCmDraftToMm(d.depth);
    const s = parseMeterCmDraftToMm(d.side);
    const b = parseMeterCmDraftToMm(d.back);
    const gRaw = parseMeterCmDraftToMm(d.guide);
    const g = clampGuideIntervalToWidth(w, gRaw);
    const hasMain = w != null && depthMm != null;
    const gw = hasMain ? parseGridMeterCmDraftToMm(d.gridWidth) : 10;
    const gd = hasMain ? parseGridMeterCmDraftToMm(d.gridDepth) : 10;
    const curtains = d.stageSleeves.map(sleeveDraftToCurtain);
    return {
      ...project,
      audienceEdge: d.audienceEdge,
      stageWidthMm: w,
      stageDepthMm: depthMm,
      sideStageMm: s,
      backStageMm: b,
      centerFieldGuideIntervalMm: g,
      /** 縦線・横線はガイド表示のみ。立ち位置吸着はしない */
      snapGrid: false,
      gridStep: d.gridStep,
      stageGridLinesVerticalEnabled: d.stageGridLinesVerticalEnabled,
      stageGridLinesHorizontalEnabled: d.stageGridLinesHorizontalEnabled,
      stageGridLinesEnabled:
        d.stageGridLinesVerticalEnabled || d.stageGridLinesHorizontalEnabled,
      stageGridSpacingWidthMm: gw,
      stageGridLineSpacingMm: gw,
      stageGridSpacingDepthMm: gd,
      dancerLabelPosition: d.dancerLabelPosition,
      stageHesoVisible: d.stageHesoVisible,
      stageCenterMarks: d.stageCenterMarks,
      stageFrontGridLinesMm: [],
      stageSleeveCurtains: curtains,
      stageSleeveCurtainDepthsMm: sleeveCurtainsToDepthsMm(curtains),
    };
  }, [project, stageAreaSettingsOpen, stageAreaSettingsDraft]);

  const onSleeveCurtainsChange = useCallback(
    (curtains: StageSleeveCurtain[]) => {
      if (!project || project.viewMode === "view") return;
      if (stageAreaSettingsOpen) {
        setStageAreaSettingsDraft((d) => ({
          ...d,
          stageSleeves: curtains.map(sleeveToDraft),
        }));
        return;
      }
      setProjectSafe((p) => ({
        ...p,
        stageSleeveCurtains: curtains,
        stageSleeveCurtainDepthsMm: sleeveCurtainsToDepthsMm(curtains),
      }));
    },
    [project, setProjectSafe, stageAreaSettingsOpen]
  );

  const onCenterMarksChange = useCallback(
    (marks: StageCenterMark[]) => {
      if (!project || project.viewMode === "view") return;
      if (stageAreaSettingsOpen) {
        setStageAreaSettingsDraft((d) => ({
          ...d,
          stageCenterMarks: marks,
          stageHesoVisible: true,
        }));
        setProjectSafe((p) => ({
          ...p,
          stageCenterMarks: marks,
          stageHesoVisible: true,
        }));
        return;
      }
      setProjectSafe((p) => ({
        ...p,
        stageCenterMarks: marks,
        stageHesoVisible: true,
      }));
    },
    [project, setProjectSafe, stageAreaSettingsOpen]
  );

  const [selectedStageLightId, setSelectedStageLightId] = useState<
    string | null
  >(null);

  const onStageLightsChange = useCallback(
    (lights: StageLightFixture[]) => {
      setProjectSafe((p) => {
        if (!p || p.viewMode === "view") return p;
        return { ...p, stageLights: lights };
      });
    },
    [setProjectSafe]
  );

  useEffect(() => {
    if (!wideEditorLayout) setFloorMarkupTool(null);
  }, [wideEditorLayout]);

  useEffect(() => {
    if (stageView !== "2d") setFloorMarkupTool(null);
  }, [stageView]);

  const dancersFor3d = useMemo(() => {
    if (!project) return [];
    if (stagePreviewDancers?.length) return stagePreviewDancers;
    if (interpolatedDancers && isPlaying) return interpolatedDancers;
    if (browseFormationDancers?.length) return browseFormationDancers;
    const f = formationById.get(project.activeFormationId);
    return f?.dancers ?? [];
  }, [
    project,
    interpolatedDancers,
    isPlaying,
    stagePreviewDancers,
    browseFormationDancers,
    formationById,
  ]);

  const onFloorTextPlaceSessionChange = useCallback((next: FloorTextPlaceSession) => {
    setFloorTextPlaceSession(next);
  }, []);

  const commitFloorTextPlace = useCallback((): boolean => {
    if (!project || project.viewMode === "view") return false;
    if (project.cues.length > 0 && !selectedCueId) return false;
    if (!floorTextPlaceSession) return false;
    const text = floorTextPlaceSession.body.trim().slice(0, 400);
    if (!text) {
      return false;
    }
    const formationId = selectedCue?.formationId ?? project.activeFormationId;
    const fs = Math.round(
      Math.min(56, Math.max(8, floorTextPlaceSession.fontSizePx))
    );
    const fw =
      Math.round(Math.min(900, Math.max(300, floorTextPlaceSession.fontWeight)) / 50) *
      50;
    const rawCol = floorTextPlaceSession.color?.trim();
    const color =
      rawCol && /^#[0-9a-fA-F]{6}$/i.test(rawCol)
        ? rawCol.toLowerCase()
        : "#fef08a";
    const fontFamily =
      (floorTextPlaceSession.fontFamily ?? "").trim() ||
      "system-ui, -apple-system, 'Segoe UI', sans-serif";
    const sc = floorTextPlaceSession.scale;
    const scale =
      typeof sc === "number" && Number.isFinite(sc) && sc > 0
        ? Math.min(8, Math.max(0.2, sc))
        : 1;
    const editTargetId = floorTextPlaceSession.editTargetId;
    const updatedFields = {
      text,
      color,
      fontFamily,
      scale,
      fontSizePx: fs,
      fontWeight: fw,
      xPct: round2Pct(floorTextPlaceSession.xPct),
      yPct: round2Pct(floorTextPlaceSession.yPct),
      textAlign: floorTextPlaceSession.textAlign ?? "left",
      showDuringGaps:
        floorTextPlaceSession.scope === "formation" &&
        floorTextPlaceSession.showDuringGaps === true
          ? true
          : undefined,
    };

    if (editTargetId) {
      // ── 既存テキストの更新 ──
      if (floorTextPlaceSession.scope === "global") {
        setProjectSafe((p) => ({
          ...p,
          globalFloorMarkup: (p.globalFloorMarkup ?? []).map((x) =>
            x.id === editTargetId && x.kind === "text"
              ? { ...x, ...updatedFields }
              : x
          ),
        }));
      } else {
        setProjectSafe((p) => ({
          ...p,
          formations: p.formations.map((f) => ({
            ...f,
            floorMarkup: (f.floorMarkup ?? []).map((x) =>
              x.id === editTargetId && x.kind === "text"
                ? { ...x, ...updatedFields }
                : x
            ),
          })),
        }));
      }
    } else {
      // ── 新規配置 ──
      const newMarkup = {
        kind: "text" as const,
        id: crypto.randomUUID(),
        layer: "stage" as const,
        ...updatedFields,
      };
      if (floorTextPlaceSession.scope === "global") {
        setProjectSafe((p) => ({
          ...p,
          globalFloorMarkup: [...(p.globalFloorMarkup ?? []), newMarkup],
        }));
      } else {
        setProjectSafe((p) => ({
          ...p,
          formations: p.formations.map((f) => {
            if (f.id !== formationId) return f;
            return { ...f, floorMarkup: [...(f.floorMarkup ?? []), newMarkup] };
          }),
        }));
      }
    }
    setFloorTextPlaceSession(null);
    return true;
  }, [
    project,
    floorTextPlaceSession,
    selectedCueId,
    selectedCue,
    setProjectSafe,
  ]);

  useEffect(() => {
    if (stageView === "3d") setFloorTextPlaceSession(null);
  }, [stageView]);

  // (removed: floorMarkupTool依存のサイドシート閉じuseEffect → floorMarkupToolは使わなくなった)

  /**
   * ＋ダンサーボタンで 1 人ずつ追加。
   * 既存の立ち位置・表示名は一切変えず、追加 1 人だけを
   * 既存印から離れた空きに置く（ピラミッド全体の並べ替えはしない）。
   */
  const addDancerFromStageToolbar = useCallback(() => {
    if (!project || project.viewMode === "view") return;
    const fid =
      selectedCue?.formationId ??
      project.formations.find((x) => x.id === project.activeFormationId)?.id ??
      project.formations[0]?.id;
    if (!fid) return;
    const f0 = project.formations.find((x) => x.id === fid);
    if (!f0) return;
    if (isDancerCountOverFreeLimit(me, f0.dancers.length + 1)) {
      requestProUpgrade("dancer_limit");
      return;
    }
    setProjectSafe((p) => {
      const f = p.formations.find((x) => x.id === fid);
      if (!f) return p;
      const n = f.dancers.length;
      if (isDancerCountOverFreeLimit(me, n + 1)) return p;
      const { xPct, yPct } = pickSpotForAppendedDancer(f.dancers);
      const newDancer = {
        id: crypto.randomUUID(),
        label: String(n + 1),
        xPct,
        yPct,
        colorIndex: modDancerColorIndex(n),
      };
      return {
        ...p,
        formations: p.formations.map((fm) =>
          fm.id === fid
            ? {
                ...fm,
                dancers: [...f.dancers.map((d) => ({ ...d })), newDancer],
                confirmedDancerCount: n + 1,
              }
            : fm
        ),
      };
    });
  }, [project, selectedCue, setProjectSafe, me, requestProUpgrade]);

  /**
   * ステージ上部の「名簿取り込み」ボタンから名簿ファイルを選んで、
   * 新しい名簿（Crew）として `project.crews` に追加する。
   *
   * 対応形式: CSV / TSV / TXT / XLSX / XLS / XLSM / ODS / HTML / PDF
   * - 1 列目に名前が入っていれば見出しなしでも取り込める。
   * - XLSX や PDF など重いライブラリは選択時に動的読み込みされる。
   * - PDF はレイアウト依存で結果が崩れることがあるため、取り込み後に確認を促す。
   */
  const importCrewCsvFromStageToolbar = useCallback(() => {
    if (!project || project.viewMode === "view") return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ROSTER_FILE_ACCEPT;
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const result = await parseRosterFile(f);
        const defaultName =
          result.baseName || `名簿 ${(project.crews?.length ?? 0) + 1}`;
        setRosterImportNameMode("kanji_full");
        setRosterImportExtraNames([]);
        setRosterImportDraft({
          rows: result.rows,
          baseName: defaultName,
          kind: result.kind,
          notice: result.notice,
        });
      } catch (e) {
        window.alert(
          e instanceof Error ? e.message : "ファイルの読み込みに失敗しました"
        );
      }
    };
    input.click();
  }, [project, setProjectSafe]);

  const exportCrewRosterSpreadsheet = useCallback(() => {
    if (!project || project.viewMode === "view") return;
    const crews = project.crews ?? [];
    if (!crews.some((c) => c.members.length > 0)) {
      window.alert("書き出す名簿メンバーがいません。");
      return;
    }
    const title =
      project.pieceTitle?.trim() ||
      crews.find((c) => c.members.length > 0)?.name ||
      "名簿";
    void (async () => {
      try {
        const { downloadRosterXlsx, downloadRosterCsv } = await import(
          "../lib/crewCsvExport"
        );
        try {
          await downloadRosterXlsx(crews, { pieceTitle: title });
        } catch {
          downloadRosterCsv(crews, { pieceTitle: title });
        }
      } catch (e) {
        window.alert(
          e instanceof Error ? e.message : "名簿の書き出しに失敗しました"
        );
      }
    })();
  }, [project]);

  const openSetPiecePicker = useCallback(() => {
    if (!project || project.viewMode === "view") return;
    const fid =
      selectedCue?.formationId ??
      project.formations.find((x) => x.id === project.activeFormationId)?.id ??
      project.formations[0]?.id;
    if (!fid) return;
    setSetPiecePickerOpen(true);
  }, [project, selectedCue]);

  /**
   * 「立ち位置保存」ボタン押下 → 管理ダイアログを開く。
   */
  const saveStageToFormationBox = useCallback(() => {
    if (!project || project.viewMode === "view") return;
    setFormationBoxManagerOpen(true);
  }, [project]);

  const confirmAddSetPiece = useCallback(
    (opts: SetPiecePickerSubmit) => {
      if (!project || project.viewMode === "view") return;
      const fid =
        selectedCue?.formationId ??
        project.formations.find((x) => x.id === project.activeFormationId)?.id ??
        project.formations[0]?.id;
      if (!fid) return;
      const pieceId = crypto.randomUUID();
      const kind: SetPieceKind = opts.kind;
      const onScreen = Boolean(opts.placeOnEditorSurface);
      const wPct = onScreen
        ? kind === "ellipse"
          ? 12
          : 14
        : kind === "ellipse"
          ? 20
          : 24;
      const hPct = onScreen
        ? kind === "ellipse"
          ? 12
          : 11
        : kind === "ellipse"
          ? 20
          : 18;
      const xPct = onScreen ? 8 : 38;
      const yPct = onScreen ? 10 : 32;
      setProjectSafe((p) => ({
        ...p,
        formations: p.formations.map((fm) =>
          fm.id === fid
            ? {
                ...fm,
                setPieces: [
                  ...(fm.setPieces ?? []),
                  {
                    id: pieceId,
                    kind,
                    fillColor: opts.fillColor,
                    label: `大道具${(fm.setPieces?.length ?? 0) + 1}`,
                    xPct,
                    yPct,
                    wPct,
                    hPct,
                    ...(onScreen ? { layer: "screen" as const } : {}),
                    interpolateInGaps: false,
                  },
                ],
              }
            : fm
        ),
      }));
      setSetPiecePickerOpen(false);
    },
    [project, selectedCue, setProjectSafe]
  );

  const handleAddCueCreated = useCallback(
    (cueId: string, startSec: number) => {
      abortStageBoardPointerGestures();
      cancelGestureHistory();
      setStagePreviewDancers(null);
      setSelectedCueIds([cueId]);
      if (typeof startSec === "number" && Number.isFinite(startSec)) {
        const proj = projectRef.current;
        pauseAndSeekPlaybackToSec({
          tRaw: startSec,
          durationSec: usePlaybackUiStore.getState().durationSec,
          trimStartSec: proj?.trimStartSec ?? 0,
          trimEndSec: proj?.trimEndSec ?? null,
        });
      }
    },
    [cancelGestureHistory]
  );

  const exportDialogEl = useMemo(
    () =>
      project ? (
        <ExportDialog
          open={exportDialogOpen}
          onClose={() => setExportDialogOpen(false)}
          project={project}
          projectName={projectName}
          stage2dVisible={stageView === "2d"}
        />
      ) : null,
    [project, exportDialogOpen, projectName, stageView]
  );

  const aiSectionKeyframesDialogEl = (
    <ApplyAiSectionKeyframesDialog
      open={sectionAutoKeyframes.confirmOpen}
      sectionCount={analysisSectionCount}
      onConfirm={sectionAutoKeyframes.confirmApplyAiSectionKeyframes}
      onCancel={sectionAutoKeyframes.dismissConfirm}
    />
  );

  const sectionFormationPatternsDialogEl = (
    <ApplySectionFormationPatternsDialog
      open={sectionFormationPatterns.dialogOpen}
      sections={sectionFormationPatterns.sections}
      onApply={sectionFormationPatterns.confirmApply}
      onCancel={sectionFormationPatterns.dismissDialog}
    />
  );

  const flowLibraryDialogEl = useMemo(
    () =>
      project ? (
        <FlowLibraryDialog
          open={flowLibraryOpen}
          onClose={() => setFlowLibraryOpen(false)}
          serverId={serverId}
          serverShareToken={serverShareToken}
          syncProjectToCloud={me ? syncProjectToCloud : undefined}
          project={project}
          setProject={setProjectSafe}
          audioDurationSec={duration}
          getWavePeaks={getWavePeaksSnapshot}
          onRestoreWaveform={restoreWavePeaks}
          getAudioBlobForFlowLibrary={getCurrentAudioBlobForFlowLibrary}
          onRequireLoginToSave={() => {
            if (!project) return;
            setFlowLibraryOpen(false);
            redirectToLoginForSave({
              navigate,
              project,
              projectName,
              serverId,
            });
          }}
        />
      ) : null,
    [
      project,
      flowLibraryOpen,
      setProjectSafe,
      duration,
      serverId,
      serverShareToken,
      me,
      syncProjectToCloud,
      getWavePeaksSnapshot,
      restoreWavePeaks,
      getCurrentAudioBlobForFlowLibrary,
      navigate,
      projectName,
    ]
  );

  /** 立ち位置管理ダイアログに渡す現在のダンサー */
  const formationBoxCurrentDancers = useMemo((): DancerSpot[] => {
    if (!project) return [];
    const fid =
      selectedCue?.formationId ??
      project.formations.find((x) => x.id === project.activeFormationId)?.id ??
      project.formations[0]?.id;
    if (!fid) return [];
    return project.formations.find((x) => x.id === fid)?.dancers ?? [];
  }, [project, selectedCue]);

  const formationBoxWorkSnapshots = useMemo(
    () => (project ? workFormationSnapshotsFromProject(project) : []),
    [project]
  );

  const formationBoxCueOrdinal = useMemo(() => {
    if (!selectedCueId) return null;
    const idx = sortedCuesForEditor.findIndex((c) => c.id === selectedCueId);
    return idx >= 0 ? idx + 1 : null;
  }, [selectedCueId, sortedCuesForEditor]);

  const formationBoxManagerDialogEl = (
    <FormationBoxManagerDialog
      open={formationBoxManagerOpen}
      onClose={() => setFormationBoxManagerOpen(false)}
      currentDancers={formationBoxCurrentDancers}
      pieceTitle={project?.pieceTitle?.trim() || projectName}
      currentCueOrdinal={formationBoxCueOrdinal}
      workSnapshots={formationBoxWorkSnapshots}
    />
  );

  const formationPresetPickerSheetEl = useMemo(
    () =>
      project ? (
        <FormationPresetPickerSheet
          open={formationPresetPickerOpen}
          onClose={() => setFormationPresetPickerOpen(false)}
          project={project}
          setProject={setProjectSafe}
          selectedCueId={selectedCueId}
          onStagePreviewChange={setStagePreviewDancers}
          onCueCreated={(id) => setSelectedCueIds([id])}
        />
      ) : null,
    [
      project,
      formationPresetPickerOpen,
      setProjectSafe,
      selectedCueId,
    ]
  );

  const addCueDialogEl = useMemo(
    () =>
      project ? (
        <AddCueWithFormationDialog
          open={addCueDialogOpen}
          onClose={() => setAddCueDialogOpen(false)}
          project={project}
          setProject={setProjectSafe}
          currentTimeSec={currentTime}
          durationSec={duration}
          selectedCueId={selectedCueId}
          onStagePreviewChange={setStagePreviewDancers}
          onImportRoster={importCrewCsvFromStageToolbar}
          onCueCreated={handleAddCueCreated}
        />
      ) : null,
    [
      project,
      addCueDialogOpen,
      setProjectSafe,
      currentTime,
      duration,
      selectedCueId,
      importCrewCsvFromStageToolbar,
      handleAddCueCreated,
    ]
  );

  const photoParseDialogEl = useMemo(
    () =>
      project ? (
        <ParsePositionFromPhotoDialog
          open={photoParseOpen}
          onClose={() => setPhotoParseOpenWrapped(false)}
          project={project}
          setProject={(action) => {
            abortStageBoardPointerGestures();
            cancelGestureHistory();
            setProjectSafe(action);
          }}
          currentTimeSec={currentTime}
          durationSec={duration}
          onCueCreated={handleAddCueCreated}
        />
      ) : null,
    [
      project,
      photoParseOpen,
      setProjectSafe,
      currentTime,
      duration,
      handleAddCueCreated,
      setPhotoParseOpenWrapped,
      cancelGestureHistory,
    ]
  );

  const rosterImportSheetEl = useMemo(
    () =>
      project && rosterImportDraft ? (
        <EditorSideSheet
          open
          zIndex={60}
          width="min(360px, 92vw)"
          onClose={() => {
            setRosterImportDraft(null);
            setRosterImportExtraNames([]);
          }}
          ariaLabelledBy="roster-import-dialog-title"
        >
          <div style={{ padding: "14px 16px" }}>
            <div
              id="roster-import-dialog-title"
              style={{ fontSize: "14px", fontWeight: 700, marginBottom: "6px" }}
            >
              名簿を取り込みます
            </div>
            <p style={{ margin: "0 0 10px", fontSize: "11px", color: "#94a3b8", lineHeight: 1.45, wordBreak: "break-all" }}>
              ステージ表示は最大8文字。同名の場合は苗字の頭1文字を自動付加。「出欠」列があれば参加行のみ取込。ひらがな表示にはフリガナ列（またはひらがなの氏名）が必要です。無いときは漢字にフォールバックします。
            </p>
            <div style={{ fontSize: "11px", fontWeight: 600, color: "#cbd5e1", marginBottom: "6px" }}>
              表示名の取り込み方
            </div>
            {ROSTER_NAME_IMPORT_MODE_OPTIONS.map((opt, idx) => (
              <label
                key={opt.value}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  marginBottom:
                    idx === ROSTER_NAME_IMPORT_MODE_OPTIONS.length - 1
                      ? "12px"
                      : "6px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                <input
                  type="radio"
                  name="roster-import-name-mode"
                  checked={rosterImportNameMode === opt.value}
                  onChange={() => setRosterImportNameMode(opt.value)}
                />
                <span>
                  <strong>{opt.label}</strong>
                  <span style={{ color: "#64748b", marginLeft: 4 }}>
                    （{opt.hint}）
                  </span>
                </span>
              </label>
            ))}
            <div
              style={{
                marginBottom: "12px",
                paddingTop: "8px",
                borderTop: "1px solid #334155",
              }}
            >
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#cbd5e1",
                  marginBottom: "6px",
                }}
              >
                メンバーを追加（任意）
              </div>
              {rosterImportExtraNames.map((extraName, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    marginBottom: "6px",
                  }}
                >
                  <input
                    type="text"
                    value={extraName}
                    placeholder="表示名"
                    maxLength={120}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRosterImportExtraNames((prev) =>
                        prev.map((x, j) => (j === idx ? v : x))
                      );
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "6px 8px",
                      borderRadius: "6px",
                      border: "1px solid #334155",
                      background: "#020617",
                      color: "#e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <button
                    type="button"
                    style={{
                      ...btnSecondary,
                      flexShrink: 0,
                      fontSize: "11px",
                      padding: "6px 8px",
                    }}
                    onClick={() =>
                      setRosterImportExtraNames((prev) =>
                        prev.filter((_, j) => j !== idx)
                      )
                    }
                  >
                    削除
                  </button>
                </div>
              ))}
              <button
                type="button"
                style={{
                  ...btnSecondary,
                  fontSize: "12px",
                  padding: "6px 10px",
                  borderColor: "#0369a1",
                  color: "#7dd3fc",
                }}
                onClick={() =>
                  setRosterImportExtraNames((prev) => [...prev, ""])
                }
              >
                ＋メンバーを追加
              </button>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                style={btnSecondary}
                onClick={() => {
                  setRosterImportDraft(null);
                  setRosterImportExtraNames([]);
                }}
              >
                キャンセル
              </button>
              <button
                type="button"
                style={{
                  ...btnSecondary,
                  borderColor: "#0284c7",
                  background: "#0ea5e9",
                  color: "#0b1220",
                  fontWeight: 600,
                }}
                onClick={() => {
                  if (!project) return;
                  const d = rosterImportDraft;
                  const extraRows = rosterImportExtraNames
                    .map((s) => s.trim())
                    .filter((s) => s.length > 0)
                    .map((label) => [label] as string[]);
                  const mergedRows = [...d.rows, ...extraRows];
                  let att = { excludedRows: 0, hadAttendanceColumn: false };
                  const crew = buildCrewFromRows(d.baseName, mergedRows, {
                    nameMode: rosterImportNameMode,
                    onAttendanceFiltered: (info) => {
                      att = info;
                    },
                  });
                  if (crew.members.length === 0) {
                    let msg =
                      `${labelForKind(d.kind)} から名前らしき列を見つけられませんでした。\n` +
                      "1 列目に名前を入れるか、見出し行に「名前」「姓」「名」「label」「name」などを含めてください。";
                    if (att.hadAttendanceColumn) {
                      msg +=
                        "\n\n出欠列は検出されましたが、参加（○・参加 など）と判定できる行がありませんでした。";
                    }
                    window.alert(msg);
                    return;
                  }
                  setProjectSafe((p) =>
                    appendCrewAndPlaceOnStage(p, crew, DEFAULT_ROSTER_CONFIRM_PRESET)
                  );
                  setRosterImportDraft(null);
                  setRosterImportExtraNames([]);
                  /** 先頭キューへ同期してから雛形選択へ */
                  window.setTimeout(() => {
                    jumpToPagerSlotRef.current(1);
                    setFormationPresetPickerOpen(true);
                  }, 0);
                  const attLine =
                    att.hadAttendanceColumn && att.excludedRows > 0
                      ? `（出欠スキップ ${att.excludedRows} 行）`
                      : "";
                  showAppToast({
                    kind: "success",
                    title: `${crew.members.length} 名をステージに配置しました`,
                    description: `雛形を選んでください。${attLine}`,
                  });
                }}
              >
                取り込む
              </button>
            </div>
          </div>
        </EditorSideSheet>
      ) : null,
    [
      project,
      rosterImportDraft,
      rosterImportNameMode,
      rosterImportExtraNames,
      setProjectSafe,
      setRosterImportDraft,
      setRosterImportNameMode,
      setRosterImportExtraNames,
      setFormationPresetPickerOpen,
      btnSecondary,
    ]
  );

  const studentViewerFocusForStage = useMemo(() => {
    if (choreoPublicView) {
      if (!choreoStudentPick) return null;
      return studentPickToStageFocus(choreoStudentPick);
    }
    if (editorViewerPreviewPick) {
      return studentPickToStageFocus(editorViewerPreviewPick);
    }
    return null;
  }, [choreoPublicView, choreoStudentPick, editorViewerPreviewPick]);

  /** 早期 return より前に置く（その後の useMemo は毎レンダーで同じ回数呼ぶ必要がある） */
  const stageZenLayout = wideEditorLayout && stageZenFullscreen;
  const mobileStackEditor =
    editorMobileStackBreakpoint &&
    !choreoPublicView &&
    !wideEditorLayout &&
    !stageZenLayout;

  /**
   * 舞台設定シートを閉じる。
   * ✕ と決定はドラフト（ヘソ位置を含む）を作品へ書き込む。取消だけ破棄。
   * デスクトップの ✕ が破棄だと、動かしたヘソが次に開いたとき消える。
   */
  const closeStageAreaSettings = useCallback(
    (mode?: "apply" | "discard" | "cancel") => {
      endGestureHistory();
      if (!project) {
        setStageAreaSettingsOpen(false);
        return;
      }
      const resolved = mode ?? "apply";
      if (resolved === "apply") {
        if (project.viewMode !== "view") {
          applyStageAreaSettingsDraft();
        }
      } else {
        const snap = hesoOpenSnapshotRef.current;
        const base = projectToStageAreaDraft(project);
        setStageAreaSettingsDraft(
          snap
            ? {
                ...base,
                stageHesoVisible: snap.stageHesoVisible,
                stageCenterMarks: snap.stageCenterMarks,
              }
            : base
        );
        if (snap && project.viewMode !== "view") {
          const same =
            (project.stageHesoVisible === true) === snap.stageHesoVisible &&
            JSON.stringify(project.stageCenterMarks ?? []) ===
              JSON.stringify(snap.stageCenterMarks);
          if (!same) {
            markHistorySkipNextPush();
            setProjectSafe((p) => ({
              ...p,
              stageHesoVisible: snap.stageHesoVisible,
              stageCenterMarks: snap.stageCenterMarks,
            }));
          }
        }
      }
      setStageAreaSettingsOpen(false);
    },
    [
      project,
      applyStageAreaSettingsDraft,
      endGestureHistory,
      markHistorySkipNextPush,
      setProjectSafe,
    ]
  );

  const handleKeyboardCloudSave = useCallback(() => {
    if (choreoPublicView) return;
    if (!project || project.viewMode === "view") return;
    if (saving) return;
    if (!me) {
      redirectToLoginForSave({
        navigate,
        project,
        projectName,
        serverId,
      });
      return;
    }
    void performCloudSave();
  }, [
    choreoPublicView,
    me,
    navigate,
    project,
    projectName,
    saving,
    serverId,
    performCloudSave,
  ]);

  const requestEditorSave = useCallback(() => {
    if (choreoPublicView) return;
    if (!project || project.viewMode === "view") return;
    if (!me) {
      redirectToLoginForSave({
        navigate,
        project,
        projectName,
        serverId,
      });
      return;
    }
    setCloudSaveDialogOpen(true);
  }, [
    choreoPublicView,
    me,
    navigate,
    project,
    projectName,
    serverId,
  ]);

  const openFlowLibraryOrLogin = useCallback(() => {
    if (choreoPublicView) return;
    if (!project) return;
    if (!me) {
      redirectToLoginForSave({
        navigate,
        project,
        projectName,
        serverId,
      });
      return;
    }
    setFlowLibraryOpen(true);
  }, [choreoPublicView, me, navigate, project, projectName, serverId]);

  /** 未ログインで保存→ログイン復帰後にクラウド保存を続行 */
  useEffect(() => {
    if (!me || choreoPublicView || !project) return;
    if (project.viewMode === "view") return;
    if (awaitingInitialName) return;
    if (!consumeSaveIntentAfterLogin()) return;
    void performCloudSave();
  }, [
    me,
    choreoPublicView,
    project,
    awaitingInitialName,
    performCloudSave,
  ]);

  const handleKeyboardUndo = useCallback(() => {
    if (choreoPublicView) return;
    if (projectRef.current?.viewMode === "view") return;
    undo();
  }, [choreoPublicView, undo]);

  const handleKeyboardRedo = useCallback(() => {
    if (choreoPublicView) return;
    if (projectRef.current?.viewMode === "view") return;
    redo();
  }, [choreoPublicView, redo]);

  useEditorKeyboardShortcuts({
    stageZenFullscreen,
    setStageZenFullscreen,
    cloudSaveDialogOpen,
    setCloudSaveDialogOpen,
    onCloudSave: handleKeyboardCloudSave,
    stageAreaSettingsOpen,
    onCloseStageAreaSettings: () => closeStageAreaSettings(),
    stageSettingsOpen,
    setStageSettingsOpen,
    exportDialogOpen,
    setExportDialogOpen,
    flowLibraryOpen,
    setFlowLibraryOpen,
    cueListModalOpen,
    setCueListModalOpen,
    shortcutsHelpOpen,
    setShortcutsHelpOpen,
    rosterImportDraft,
    setRosterImportDraft,
    setRosterImportExtraNames,
    undo: handleKeyboardUndo,
    redo: handleKeyboardRedo,
    getTrimStartSec: () => projectRef.current?.trimStartSec ?? 0,
    onSelectAdjacentCue: selectAdjacentCueByKeyboard,
    getSeekContext: getKeyboardSeekContext,
  });

  /**
   * モバイルエディタのコンテナスタイル。
   * 縦: flex column
   * 横: CSS Grid 3ゾーン
   *   行1: wave（上段全幅）
   *   行2: stage（左）/ tools（右・縦スクロール）
   */
  const dynamicContainerStyle = useMemo<CSSProperties>(() => {
    if (!mobileStackEditor) return {};
    if (editorMobileLandscape) {
      return {
        display: "grid",
        gridTemplateColumns: "1fr min(56px, 14vw)",
        gridTemplateRows: "auto 1fr",
        gridTemplateAreas: '"wave wave" "stage tools"',
        flex: 1,
        minHeight: 0,
        width: "100%",
        maxWidth: "100%",
        overflow: "hidden",
        backgroundColor: "#020617",
      };
    }
    // 縦画面: flex column
    return {
      display: "flex",
      flexDirection: "column",
      flex: 1,
      minHeight: 0,
      width: "100%",
      maxWidth: "100%",
      overflow: "hidden",
      backgroundColor: "#020617",
      overscrollBehaviorY: "contain",
    };
  }, [mobileStackEditor, editorMobileLandscape]);

  const dynamicStageShellStyle = useMemo<CSSProperties>(() => {
    if (!mobileStackEditor) return {};
    if (editorMobileLandscape) {
      // 横画面 2カラム: ステージが左カラム全高を占める
      return {
        gridArea: "stage",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden",
        background: "#000",
        position: "relative",
        borderRight: "1px solid #1e293b",
        borderBottom: "none",
      };
    }
    // 縦画面 (MobileShell 内): flex-1 でホスト全高を使う。maxHeight はシェル外レイアウト用に残さない
    return {
      flex: "1 1 0%",
      minHeight: 0,
      maxHeight: "none",
      position: "relative",
      borderBottom: "1px solid #1e293b",
      borderRight: "none",
      overflow: "hidden",
      background: "#000",
    };
  }, [mobileStackEditor, editorMobileLandscape]);

  const dynamicToolsAsideStyle = useMemo<CSSProperties>(() => {
    if (!mobileStackEditor) return {};
    if (editorMobileLandscape) {
      // 横画面: CSS Grid の tools エリア（右端）に縦一列で配置、縦スクロール可
      return {
        gridArea: "tools",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        minHeight: 0,
        overflowY: "auto",
        overflowX: "hidden",
        WebkitOverflowScrolling: "touch",
        overscrollBehaviorY: "contain",
        padding:
          "4px max(4px, env(safe-area-inset-right, 0px)) max(6px, env(safe-area-inset-bottom, 0px)) 4px",
        backgroundColor: "#0f172a",
        borderLeft: "1px solid #1e293b",
        gap: 4,
      };
    }
    // 縦画面: 常時コンパクト横スクロール行として最下部に固定
    return {
      flex: "0 0 auto",
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      minHeight: 0,
      minWidth: 0,
      overflowX: "auto",
      overflowY: "hidden",
      WebkitOverflowScrolling: "touch",
      overscrollBehaviorX: "contain",
      padding:
        "4px max(8px, env(safe-area-inset-right, 0px)) max(8px, env(safe-area-inset-bottom, 0px)) max(8px, env(safe-area-inset-left, 0px))",
      backgroundColor: "#0f172a",
      borderTop: "1px solid #1e293b",
      gap: 6,
    };
  }, [mobileStackEditor, editorMobileLandscape]);

  const mobileTimelineDockLeading = useMemo(() => {
    if (!mobileStackEditor) return undefined;
    return (
      <>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: shell.textMuted,
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
          }}
        >
          波形・再生
        </span>
        <button
          type="button"
          style={{
            ...btnSecondary,
            padding: "4px 10px",
            fontSize: 11,
            fontWeight: 600,
            touchAction: "manipulation",
            flexShrink: 0,
          }}
          aria-expanded={mobileEditorWaveExpanded}
          onPointerDown={() => {
            if (mobileEditorWaveExpanded) abortTimelineWavePointerGestures();
          }}
          onClick={() => setMobileEditorWaveExpanded((v) => !v)}
        >
          {mobileEditorWaveExpanded ? "たたむ" : "ひろげる"}
        </button>
      </>
    );
  }, [mobileStackEditor, mobileEditorWaveExpanded]);

  if (loadError) {
    return (
      <>
        {playbackAudioElement}
        <div style={{ padding: 24, color: "#f87171" }}>
          {loadError}{" "}
          <Link to="/" style={{ color: "#93c5fd" }}>
            {t("common.backProjects")}
          </Link>
        </div>
      </>
    );
  }

  if (collabActive && !yjsCollab.synced) {
    return (
      <>
        {playbackAudioElement}
        <div style={{ padding: 24, color: "#94a3b8" }}>
          {t("common.loading")}
        </div>
      </>
    );
  }

  if (!project) {
    return (
      <>
        {playbackAudioElement}
        <div style={{ padding: 24, color: "#94a3b8" }}>{t("common.loading")}</div>
      </>
    );
  }

  if (awaitingInitialName) {
    return (
      <>
        {playbackAudioElement}
        <NewProjectNameDialog
          title={t("newProject.title")}
          label={t("newProject.label")}
          placeholder={t("newProject.placeholder")}
          confirmLabel={t("newProject.confirm")}
          cancelLabel={t("newProject.cancel")}
          hint={t("newProject.hint")}
          initialValue={
            !isUntitledProjectName(projectName) ? projectName : ""
          }
          onCancel={() => navigate("/")}
          onConfirm={(name) => {
            setProjectName(name);
            setProjectSafe((p) => (p ? { ...p, pieceTitle: name } : p));
            navigate(
              {
                pathname: "/editor/new",
                search: `?name=${encodeURIComponent(name)}`,
              },
              { replace: true }
            );
          }}
        />
      </>
    );
  }

  if (choreoPublicView && choreoStudentPick == null) {
    return (
      <>
        {playbackAudioElement}
        <ChoreoStudentViewGate
          pieceTitle={project.pieceTitle}
          entries={getViewRosterEntries(project)}
          gateMode="pick"
          onPick={(p) => {
            applyChoreoStudentPick(p);
          }}
        />
      </>
    );
  }

  const stageBoardProject = projectForStageBoard ?? project;

  const hasRosterMembers = project.crews.some((c) => c.members.length > 0);
  /** 名簿ストリップのみ表示しタイムライン列を隠す（取り込み直後や「メンバーを表示」から） */
  const rosterOnlyMode =
    project.rosterHidesTimeline === true && hasRosterMembers;
  /** 常に上部に波形・再生を固定（幅に関係なく常時 top dock を使う） */
  const showTopWaveDock = !!project && !stageZenFullscreen;
  /** 固定シェル時：名簿行の有無で上部ドックの確保高さを変え、波形が切れないようにする */
  const editorShellTopWavePx =
    EDITOR_SHELL_TOP_WAVE_BASE_PX +
    (hasRosterMembers && project.rosterHidesTimeline !== true
      ? EDITOR_SHELL_TOP_WAVE_ROSTER_ROW_PX
      : 0);

  /** 生徒閲覧 /view：狭い画面ではステージ優先の 2 行グリッド */
  const publicNarrowLayout =
    choreoPublicView && !wideEditorLayout && !stageZenLayout;

  // wideEditorLayout時は常に固定 160px 下バー
  const wideBottomDockPx = topDockRowPx != null
    ? Math.max(TOP_DOCK_HEIGHT_WIDE_PX, clampTopDockRowPx(topDockRowPx))
    : TOP_DOCK_HEIGHT_WIDE_PX;
  const editorTopDockHeightPx = wideEditorLayout
    ? wideBottomDockPx
    : TOP_DOCK_HEIGHT_PX;
  const editorPaneGridTemplateRows = stageZenLayout
    ? "1fr"
    : wideEditorLayout
      ? "minmax(0, 1fr)"  // 波形バーはflexラッパー下段に独立配置
      : publicNarrowLayout
        ? "1fr" // 生徒閲覧: 波形は EditorPageLayout 上部ドック、ステージはこのグリッド
        : "auto auto auto auto";

  const editorPaneGridTemplateColumns = stageZenLayout
    ? "1fr"
    : editorGridColumns;

  const choreoToolbarSharedProps = {
    stageShapeActive:
      isCustomStageShapeActive(project.stageShape) ||
      (project.hanamichiEnabled ?? false),
    disabled: project.viewMode === "view",
    onOpenStageShapePicker: () => setStageShapePickerOpen(true),
    onOpenSetPiecePicker: openSetPiecePicker,
    onOpenShortcutsHelp: () => setShortcutsHelpOpen(true),
    onOpenExport: () => setExportDialogOpen(true),
  };

  const timelinePanelEl = (
    <TimelinePanel
      ref={timelineRef}
      project={project}
      setProject={setProjectSafe}
      serverProjectId={serverId}
      loggedIn={!!me}
      onStagePreviewChange={setStagePreviewDancers}
      onFormationChosenFromCueList={() => {
        // 停止中のキュー選択・新規作成時のみ。再生中の複製などは呼び出し側でスキップ済み。
        setIsPlaying(false);
      }}
      onUndo={undo}
      onRedo={redo}
      undoDisabled={
        collabActive
          ? project.viewMode === "view" || yjsCollab.undoStackSize === 0
          : stageUndoDisabledFromHistory
      }
      redoDisabled={
        collabActive
          ? project.viewMode === "view" || yjsCollab.redoStackSize === 0
          : stageRedoDisabledFromHistory
      }
      selectedCueIds={selectedCueIds}
      onSelectedCueIdsChange={setSelectedCueIds}
      formationIdForNewCue={selectedCue?.formationId ?? project.activeFormationId}
      wideWorkbench={wideEditorLayout}
      compactTopDock={
        showTopWaveDock || publicNarrowLayout || mobileStackEditor
      }
      editorMobileStack={mobileStackEditor}
      compactDockLeading={mobileTimelineDockLeading}
      cueListPortalTarget={showTopWaveDock ? cueListPortalEl : null}
      showFormationChange={
        wideEditorLayout &&
        !choreoPublicView &&
        project.viewMode !== "view"
      }
      onOpenFormationChange={() => setFormationPresetPickerOpen(true)}
      onRequestAddCueAtTime={() => setAddCueDialogOpen(true)}
      onSave={openFlowLibraryOrLogin}
      onOpenAudioImport={openAudioImport}
      onApplyAiSectionKeyframes={
        sectionAutoKeyframes.requestApplyAiSectionKeyframes
      }
      aiSectionKeyframesAvailable={sectionAutoKeyframes.canOffer}
      onApplySectionFormationPatterns={sectionFormationPatterns.openDialog}
      sectionFormationPatternsAvailable={sectionFormationPatterns.canOffer}
      floatingChrome={wideEditorLayout && !mobileStackEditor}
      onAddDancer={
        wideEditorLayout && !choreoPublicView
          ? addDancerFromStageToolbar
          : undefined
      }
      onToggleRightPane={
        wideEditorLayout && !choreoPublicView
          ? () => setRightPaneCollapsed((v) => !v)
          : undefined
      }
      rightPaneOpen={wideEditorLayout ? !rightPaneCollapsed : false}
      playbackRate={project.playbackRate ?? 1}
      onPlaybackRateChange={(rate) => {
        setProjectSafe((p) => ({ ...p, playbackRate: rate }));
      }}
      audioFileInputRef={editorAudioSession.audioFileInputRef}
      extractProgress={editorAudioSession.extractProgress}
      onPickAudio={editorAudioSession.onPickAudio}
      onOpenPathEditor={(cueId) => setPathEditorCueId(cueId)}
      onOpenLightingSettings={(cueId) => {
        useStageLightsViewStore.getState().setVisibleOnStage(true);
        if (cueId) {
          const cue = project?.cues.find((c) => c.id === cueId);
          if (cue) {
            const mid = (cue.tStartSec + cue.tEndSec) / 2;
            usePlaybackUiStore.getState().setIsPlaying(false);
            usePlaybackUiStore.getState().setCurrentTimeSec(mid);
            try {
              playbackEngine.pause();
              playbackEngine.seek(mid);
            } catch {
              /* ignore */
            }
            setSelectedCueIds([cueId]);
          }
        }
        setFloorTextPreferredTab("lights");
        setFloorTextSideSheetOpen(true);
      }}
      onFocusCueForLighting={(cueId) => {
        useStageLightsViewStore.getState().setVisibleOnStage(true);
        const cue = project?.cues.find((c) => c.id === cueId);
        if (!cue) return;
        const mid = (cue.tStartSec + cue.tEndSec) / 2;
        usePlaybackUiStore.getState().setIsPlaying(false);
        usePlaybackUiStore.getState().setCurrentTimeSec(mid);
        try {
          playbackEngine.pause();
          playbackEngine.seek(mid);
        } catch {
          /* ignore */
        }
        setSelectedCueIds([cueId]);
      }}
      onOpenFormationChange={() => setFormationPresetPickerOpen(true)}
      onOpenGapLightingSettings={(nextCueId) => {
        if (!project) return;
        const sorted = [...project.cues].sort(
          (a, b) =>
            a.tStartSec - b.tStartSec ||
            a.tEndSec - b.tEndSec ||
            a.id.localeCompare(b.id)
        );
        const i = sorted.findIndex((c) => c.id === nextCueId);
        const prev = i > 0 ? sorted[i - 1]! : null;
        const next = i >= 0 ? sorted[i]! : null;
        if (prev && next) {
          const mid = (prev.tEndSec + next.tStartSec) / 2;
          usePlaybackUiStore.getState().setIsPlaying(false);
          usePlaybackUiStore.getState().setCurrentTimeSec(mid);
          try {
            playbackEngine.pause();
            playbackEngine.seek(mid);
          } catch {
            /* ignore */
          }
          setSelectedCueIds([prev.id]);
        } else if (prev) {
          setSelectedCueIds([prev.id]);
        }
        setFloorTextPreferredTab("lights");
        setFloorTextSideSheetOpen(true);
      }}
      publicShareView={choreoPublicView}
      topDockHeightPx={
        showTopWaveDock && !mobileStackEditor ? editorTopDockHeightPx : null
      }
    />
  );

  const stageUndoDisabled = stageUndoDisabledFromHistory;
  const stageRedoDisabled = stageRedoDisabledFromHistory;
  const workbenchInRightRail = wideEditorLayout && !rightPaneCollapsed;

  const stageWorkbenchProps: Omit<EditorStageWorkbenchProps, "layout"> = {
    project,
    setProjectSafe,
    selectedCueId,
    selectedCue: selectedCue ?? null,
    stageAreaSettingsOpen,
    setStageAreaSettingsOpen,
    stageUndoDisabled,
    stageRedoDisabled,
    undo,
    redo,
    setAddCueDialogOpen,
    onOpenPhotoParse: () => setPhotoParseOpenWrapped(true),
    saveStageToFormationBox,
    setFlowLibraryOpen,
    addDancerFromStageToolbar,
    importCrewCsvFromStageToolbar,
    exportCrewRosterSpreadsheet,
    stageView,
    setStageView,
    floorTextPlaceSession,
    setFloorTextPlaceSession,
    commitFloorTextPlace,
    hasRosterMembers,
    /** 右列でもステージ床テキストを配置できるように常に出す（上部ドック時も非表示にしない） */
    hideFloorTextToolbar: false,
    hideUndoRedoInRail: showTopWaveDock,
    choreoToolbarProps: choreoToolbarSharedProps,
    onOpenCueListModal: showTopWaveDock
      ? () => setCueListModalOpen(true)
      : undefined,
    onOpenAudioImport: openAudioImport,
    onPreloadFfmpegForAudio: () => {
      void preloadFFmpegWasm();
    },
    onEnterStageZen: () => {
      setFloorTextPlaceSession(null);
      setStageZenFullscreen(true);
    },
    stageZenEligible: showTopWaveDock && !rightPaneCollapsed,
    onOpenShareLinks: choreoPublicView ? undefined : () => setShareLinksOpen(true),
    /** false: 未保存でも押せる。シート側でクラウド保存の案内を出す（serverId なしで無効化すると「動かない」ように見える） */
    shareLinksButtonDisabled: false,
    onOpenViewerMode: choreoPublicView
      ? () => setChoreoMemberSheetOpen(true)
      : () => setEditorViewerSheetOpen(true),
    ...(!choreoPublicView
      ? {
          onOpenCloudSave: requestEditorSave,
          cloudSaveDisabled: saving,
          cloudSaveRailLine1: t("editor.cloudSaveRailLine1"),
          cloudSaveRailLine2: !me
            ? t("editor.saveNeedLoginShort")
            : serverId
              ? t("editor.saveOverwrite")
              : t("editor.save"),
          cloudSaveRailTitle: !me
            ? t("editor.saveNeedLoginTitle")
            : serverId
              ? `${t("editor.saveTitleOverwrite")}（⌘S / Ctrl+S）`
              : `${t("editor.saveTitleNew")}（⌘S / Ctrl+S）`,
        }
      : {}),
  };

  const editorLayoutProps: EditorLayoutProps = {
    activeFormationId,
    addCueDialogEl,
    photoParseDialogEl,
    addDancerFromStageToolbar,
    aiSuggestOpen,
    applyStageAreaSettingsDraft,
    closeStageAreaSettings,
    beginGestureHistory,
    browseFloorMarkup,
    browseFormationDancers,
    browseSetPieces,
    cancelGestureHistory,
    choreoMemberSheetOpen,
    choreoPublicView,
    choreoStudentPick,
    choreoToolbarSharedProps,
    cloudSaveDialogOpen,
    collabActive,
    commitFloorTextPlace,
    confirmAddSetPiece,
    cueById,
    cueListModalOpen,
    cuesSortedForStageJump,
    currentTime,
    dancersFor3d,
    duration,
    dynamicContainerStyle,
    dynamicStageShellStyle,
    dynamicToolsAsideStyle,
    editorMobileLandscape,
    editorPaneGridTemplateColumns,
    editorPaneGridTemplateRows,
    editorPaneRef,
    editorSurfaceEl,
    editorViewerSheetOpen,
    endGestureHistory,
    endSplitDrag,
    endTopDockResize,
    exportDialogEl,
    floorMarkupTool,
    floorLineScope,
    floorTextPlaceSession,
    floorTextSideSheetOpen,
    floorTextPreferredTab,
    flowLibraryDialogEl,
    formationBoxManagerDialogEl,
    formationPresetPickerOpen,
    formationPresetPickerSheetEl,
    setFormationPresetPickerOpen,
    formationById,
    getWavePeaksSnapshot,
    hasRosterMembers,
    importCrewCsvFromStageToolbar,
    exportCrewRosterSpreadsheet,
    isPlaying,
    jumpToPagerSlot,
    historyOverlayEpoch,
    markHistorySkipNextPush,
    me,
    memberRosterSheetOpen,
    mobileEditorToolsExpanded,
    mobileEditorWaveExpanded,
    mobileStackEditor,
    onFloorTextPlaceSessionChange,
    onRosterConfirmReturnToTimeline,
    onSplitLostCapture,
    onSplitPointerDown,
    onSplitPointerMove,
    onSleeveCurtainsChange,
    onCenterMarksChange,
    onStageLightsChange,
    selectedStageLightId,
    setSelectedStageLightId,
    onTopDockResizeDoubleClick,
    onTopDockResizeDown,
    onTopDockResizeMove,
    onUpdateGlobalFloorMarkup,
    openAudioImport,
    pathEditorCueId,
    performCloudSave,
    playbackAudioElement,
    playbackDancersForStage,
    playbackFloorMarkupForStage,
    playbackSetPiecesForStage,
    project,
    projectName,
    publicNarrowLayout,
    publicViewTightHeight,
    audienceEdgeOverride: choreoPublicView
      ? viewerAudienceEdge
      : editorAudienceEdge,
    editorAudiencePerspective,
    setEditorAudiencePerspective,
    viewerStageMemoTexts,
    viewerBarHeightPx,
    onViewerBarHeightChange: setViewerBarHeightPx,
    viewerChromeInsets,
    onViewerChromeInsetsChange: setViewerChromeInsets,
    onViewerCuePrev,
    onViewerCueNext,
    resyncViewerPlayback,
    reloadViewerAudio,
    redo,
    rightPaneCollapsed,
    rightPaneStackRef,
    rightPaneTopSectionStyle,
    rosterImportSheetEl,
    rosterOnlyMode,
    saveStageToFormationBox,
    saving,
    selectedCue,
    selectedCueId,
    serverId,
    setAddCueDialogOpen,
    setPhotoParseOpen: setPhotoParseOpenWrapped,
    setAiSuggestOpen,
    setChoreoMemberSheetOpen,
    applyChoreoStudentPick,
    onPickViewerAll,
    onPickViewerIndividual,
    viewerRosterMemberCount,
    setCloudSaveDialogOpen,
    setCueListModalOpen,
    setCueListPortalEl,
    setEditorSurfaceEl,
    setEditorViewerPreviewPick,
    setEditorViewerSheetOpen,
    setFloorMarkupTool,
    setFloorLineScope,
    setFloorTextPlaceSession,
    setFloorTextSideSheetOpen,
    setFloorTextPreferredTab,
    setFlowLibraryOpen,
    setMemberRosterSheetOpen,
    setMobileEditorToolsExpanded,
    setMobileEditorWaveExpanded,
    setPathEditorCueId,
    setPiecePickerOpen,
    setProjectSafe,
    setRightPaneCollapsed,
    setSelectedCueIds,
    setSetPiecePickerOpen,
    setShareLinksOpen,
    setShortcutsHelpOpen,
    setShowMotionArrows,
    setStageAreaPresetList,
    setStageAreaPresetSelectNonce,
    setStageAreaSettingsDraft,
    setStageAreaSettingsOpen,
    setStagePreviewDancers,
    setStageSettingsOpen,
    setStageShapePickerOpen,
    setStageView,
    setStageZenFullscreen,
    setTextPanelPortalEl,
    shareLinksOpen,
    shareLinksUrls,
    shortcutsHelpOpen,
    showMotionArrows,
    showTopWaveDock,
    sortedCuesForEditor,
    stageAreaDraftHasMainFloor,
    stageAreaPresetList,
    stageAreaPresetSelectNonce,
    stageAreaSettingsDraft,
    stageAreaSettingsDraftRef,
    stageAreaSettingsOpen,
    stageBoardProject,
    stagePreviewDancers,
    stageRedoDisabled,
    stageSectionRef,
    stageSettingsOpen,
    stageShapePickerOpen,
    stageUndoDisabled,
    stageWorkbenchProps,
    stageView,
    stageZenLayout,
    studentViewerFocusForStage,
    t,
    textPanelPortalEl,
    timelinePanelEl,
    timelineRef,
    topDockSectionRef,
    undo,
    viewerLocalStorageKey,
    wideBottomDockPx,
    editorTopDockHeightPx,
    wideEditorLayout,
    workbenchInRightRail,
  };

  return (
    <>
      {playbackAudioElement}
      <ProjectConflictDialog
        open={Boolean(pendingLoadConflict)}
        kind="load-draft"
        serverUpdatedAt={pendingLoadConflict?.serverUpdatedAt}
        localSavedAt={pendingLoadConflict?.localSavedAt}
        onKeepLocal={resolveLoadConflictKeepLocal}
        onTakeServer={resolveLoadConflictTakeServer}
      />
      <ProjectConflictDialog
        open={Boolean(saveConflict)}
        kind="save-stale"
        serverUpdatedAt={saveConflict?.serverUpdatedAt}
        onKeepLocal={() => {
          void (async () => {
            setSaving(true);
            try {
              await syncProjectToCloud({ force: true });
              setSaveConflict(null);
            } catch (e) {
              alert(
                e instanceof Error ? e.message : t("editor.cloudSave.errSaveFailed")
              );
            } finally {
              setSaving(false);
            }
          })();
        }}
        onTakeServer={() => {
          if (!saveConflict) return;
          setPlainProject(saveConflict.serverJson);
          setProjectName(saveConflict.serverName);
          setKnownServerUpdatedAt(saveConflict.serverUpdatedAt);
          if (serverId != null) clearEditorDraft(serverId);
          setSaveConflict(null);
        }}
        onCancel={() => setSaveConflict(null)}
      />
      {!choreoPublicView ? (
        <TimelineAudioChrome
          audioFileInputRef={editorAudioSession.audioFileInputRef}
          extractProgress={editorAudioSession.extractProgress}
          onPickAudio={editorAudioSession.onPickAudio}
          onPreloadFfmpegPointer={() => {
            void preloadFFmpegWasm();
          }}
        />
      ) : null}
      {openedFromDeviceCache || savedOnDevice ? (
        <div
          role="status"
          style={{
            padding: "10px 16px",
            background: "rgba(30, 58, 138, 0.35)",
            borderBottom: "1px solid rgba(147, 197, 253, 0.45)",
            color: "#dbeafe",
            fontSize: "13px",
            lineHeight: 1.5,
          }}
        >
          {t("editor.offlineCopy")}
        </div>
      ) : null}
      {collabUnavailableNotice ? (
        <div
          role="status"
          style={{
            padding: "10px 16px",
            background: "rgba(120, 80, 0, 0.25)",
            borderBottom: "1px solid rgba(251, 191, 36, 0.45)",
            color: "#fde68a",
            fontSize: "13px",
            lineHeight: 1.5,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 12,
            justifyContent: "space-between",
          }}
        >
          <span>{t("editor.collabUnavailable")}</span>
          <button
            type="button"
            style={{ ...btnSecondary, fontSize: "12px", padding: "6px 12px" }}
            onClick={() =>
              navigate({ pathname: location.pathname, search: "" }, { replace: true })
            }
          >
            {t("editor.collabOpenNormal")}
          </button>
        </div>
      ) : null}
      <EditorPageLayout {...editorLayoutProps} />
      <EditorRealtimePeersBadge peers={realtime.peers} />
      {aiSectionKeyframesDialogEl}
      {sectionFormationPatternsDialogEl}
      {sectionAutoKeyframes.pendingOffer &&
      sectionAutoKeyframes.canOffer &&
      !sectionAutoKeyframes.confirmOpen ? (
        <div
          role="status"
          style={{
            position: "fixed",
            right: 16,
            bottom: 16,
            zIndex: 70,
            maxWidth: 320,
            padding: "12px 14px",
            borderRadius: 12,
            border: "1px solid #334155",
            background: "rgba(15, 23, 42, 0.96)",
            color: "#e2e8f0",
            boxShadow: "0 12px 28px rgba(0,0,0,0.4)",
            fontSize: 13,
            lineHeight: 1.45,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            AIセクションのキーフレームを置けます
          </div>
          <div style={{ color: "#94a3b8", marginBottom: 10 }}>
            解析結果のセクション頭に合わせて、タイムラインのキューを再配置できます。
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={sectionAutoKeyframes.dismissPendingOffer}
              style={{
                border: "1px solid #475569",
                background: "transparent",
                color: "#cbd5e1",
                borderRadius: 8,
                padding: "6px 10px",
                cursor: "pointer",
              }}
            >
              あとで
            </button>
            <button
              type="button"
              onClick={sectionAutoKeyframes.requestApplyAiSectionKeyframes}
              style={{
                border: "1px solid #f59e0b",
                background: "#f59e0b",
                color: "#0f172a",
                borderRadius: 8,
                padding: "6px 10px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              配置する
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
